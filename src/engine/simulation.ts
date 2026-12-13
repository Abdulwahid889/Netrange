import { EventQueue } from "./eventQueue";
import { mulberry32 } from "./rng";
import { TcpStack } from "./tcp";
import type {
  FirewallRule,
  InFlight,
  Layer,
  Link,
  NetNode,
  Packet,
  PacketClass,
  PingOptions,
  Snapshot,
  TelemetryCategory,
  TelemetryEvent,
  TelemetryLevel,
  Topology,
  UdpPayload,
} from "./types";

type UdpHandler = (packet: Packet, payload: UdpPayload) => void;

interface PingSession {
  id: number;
  fromNode: string;
  dstIp: string;
  count: number;
  sent: number;
  received: number;
  rtts: number[];
  pending: Map<number, { sentAt: number; done: boolean }>;
  onDone?: (r: PingResult) => void;
}

export interface PingResult {
  ip: string;
  sent: number;
  received: number;
  lossPct: number;
  avgMs: number | null;
  rtts: number[];
}

interface Flow {
  key: string;
  proto: string;
  src: string;
  dst: string;
  srcPort: number;
  dstPort: number;
  direction: string;
  start: number;
  bytesOut: number;
  bytesIn: number;
  tag?: string;
  ended: boolean;
}

/**
 * Discrete-event network simulator.
 *
 * Time only moves forward by popping the next event off the queue.
 * Handling an event (a packet arriving, a timer firing) schedules new events.
 * Nothing is pre-scripted: every log line comes out of this loop.
 */
export class Simulation {
  now = 0;

  readonly nodes = new Map<string, NetNode>();
  readonly links = new Map<string, Link>();
  readonly firewallRules: FirewallRule[] = [];
  readonly rng: () => number;
  /** Nodes we don't own (internet hosts): their services produce no logs for us. */
  readonly quiet = new Set<string>();

  private queue = new EventQueue();
  private ipToNode = new Map<string, string>();
  private routes = new Map<string, Map<string, string>>();
  private busyUntil = new Map<string, number>();
  private inFlight = new Map<number, { flight: InFlight; packet: Packet }>();
  private listeners: Array<(e: TelemetryEvent) => void> = [];
  private nextPacketId = 1;
  private nextEventId = 1;
  private nextPingId = 1;
  private pings = new Map<number, PingSession>();
  private udp = new Map<string, Map<number, UdpHandler>>();
  private stacks = new Map<string, TcpStack>();
  private flows = new Map<string, Flow>();
  private loadSamples = new Map<string, Array<{ t: number; bytes: number }>>();
  private ephemeral = new Map<string, number>();

  constructor(topology: Topology, seed = 1) {
    this.rng = mulberry32(seed);
    for (const n of topology.nodes) {
      this.nodes.set(n.id, { ...n });
      this.ipToNode.set(n.ip, n.id);
    }
    for (const l of topology.links) this.links.set(l.id, { ...l });
    this.recomputeRoutes();
  }

  // ---------------------------------------------------------------- clock

  runUntil(t: number): void {
    for (;;) {
      const next = this.queue.peekTime();
      if (next === undefined || next > t) break;
      const ev = this.queue.pop()!;
      this.now = ev.time;
      ev.handler();
    }
    if (t > this.now) this.now = t;
  }

  /** Run until the queue is empty or `maxTime` is reached (handy in tests). */
  runToCompletion(maxTime = 60_000): void {
    while (this.queue.size > 0) {
      const next = this.queue.peekTime()!;
      if (next > maxTime) break;
      this.runUntil(next);
    }
  }

  schedule(at: number, handler: () => void): void {
    this.queue.push(Math.max(at, this.now), handler);
  }

  after(ms: number, handler: () => void): void {
    this.schedule(this.now + ms, handler);
  }

  // ------------------------------------------------------------ telemetry

  onTelemetry(cb: (e: TelemetryEvent) => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  emit(
    source: string,
    category: TelemetryCategory,
    level: TelemetryLevel,
    message: string,
    fields: TelemetryEvent["fields"] = {},
  ): void {
    const e: TelemetryEvent = { id: this.nextEventId++, t: this.now, source, category, level, message, fields };
    for (const l of this.listeners) l(e);
  }

  // ------------------------------------------------------------- helpers

  node(id: string): NetNode {
    const n = this.nodes.get(id);
    if (!n) throw new Error(`Unknown node ${id}`);
    return n;
  }

  nodeByIp(ip: string): NetNode | undefined {
    const id = this.ipToNode.get(ip);
    return id ? this.nodes.get(id) : undefined;
  }

  newPacketId(): number {
    return this.nextPacketId++;
  }

  allocPort(nodeId: string): number {
    const p = this.ephemeral.get(nodeId) ?? 49152 + Math.floor(this.rng() * 8000);
    this.ephemeral.set(nodeId, p + 1);
    return p;
  }

  tcp(nodeId: string): TcpStack {
    let s = this.stacks.get(nodeId);
    if (!s) {
      s = new TcpStack(this, nodeId);
      this.stacks.set(nodeId, s);
    }
    return s;
  }

  bindUdp(nodeId: string, port: number, handler: UdpHandler): void {
    let m = this.udp.get(nodeId);
    if (!m) this.udp.set(nodeId, (m = new Map()));
    m.set(port, handler);
  }

  unbindUdp(nodeId: string, port: number): void {
    this.udp.get(nodeId)?.delete(port);
  }

  // -------------------------------------------------------------- routing

  private linkBetween(a: string, b: string): Link | undefined {
    for (const l of this.links.values()) {
      if ((l.a === a && l.b === b) || (l.a === b && l.b === a)) return l;
    }
    return undefined;
  }

  private neighbors(id: string, onlyUp = true): string[] {
    const out: string[] = [];
    for (const l of this.links.values()) {
      if (onlyUp && !l.up) continue;
      if (l.a === id) out.push(l.b);
      else if (l.b === id) out.push(l.a);
    }
    return out;
  }

  /** Shortest path by hop count. Only routers and firewalls forward traffic. */
  recomputeRoutes(): void {
    this.routes.clear();
    for (const src of this.nodes.keys()) {
      const firstHop = new Map<string, string>();
      const visited = new Set([src]);
      const queue: string[] = [src];
      while (queue.length) {
        const u = queue.shift()!;
        const kind = this.nodes.get(u)!.kind;
        if (u !== src && kind !== "router" && kind !== "firewall") continue;
        for (const v of this.neighbors(u)) {
          if (visited.has(v)) continue;
          visited.add(v);
          firstHop.set(v, u === src ? v : firstHop.get(u)!);
          queue.push(v);
        }
      }
      this.routes.set(src, firstHop);
    }
  }

  // -------------------------------------------------------------- packets

  /** Hand a packet to the network at `nodeId`. Returns false if it can't be routed. */
  send(nodeId: string, packet: Packet): boolean {
    const node = this.node(nodeId);
    const dstNode = this.ipToNode.get(packet.dst);
    if (dstNode === nodeId) {
      // Loopback.
      this.schedule(this.now, () => this.receive(node, packet));
      return true;
    }
    if (!dstNode) {
      this.emit(node.label, "routing", "error", `Destination ${packet.dst} unreachable: no such host`, {
        node: node.ip,
        dst: packet.dst,
        ...(packet.tag ? { _attack: true } : {}),
      });
      return false;
    }
    const hop = this.routes.get(nodeId)?.get(dstNode);
    if (!hop) {
      this.emit(node.label, "routing", "error", `No route to host ${packet.dst}`, {
        node: node.ip,
        dst: packet.dst,
        ...(packet.tag ? { _attack: true } : {}),
      });
      return false;
    }
    this.transmit(nodeId, hop, packet);
    return true;
  }

  private transmit(from: string, to: string, packet: Packet): void {
    const link = this.linkBetween(from, to)!;
    const serializationMs = ((packet.size * 8) / (link.bandwidthMbps * 1e6)) * 1000;
    const dirKey = `${link.id}:${from}`;
    const start = Math.max(this.now, this.busyUntil.get(dirKey) ?? 0);
    this.busyUntil.set(dirKey, start + serializationMs);
    const arriveAt = start + serializationMs + link.latencyMs;
    const lost = this.rng() < link.lossRate;

    let samples = this.loadSamples.get(link.id);
    if (!samples) this.loadSamples.set(link.id, (samples = []));
    samples.push({ t: start, bytes: packet.size });

    const flight: InFlight = {
      packetId: packet.id,
      linkId: link.id,
      from,
      to,
      departAt: start,
      arriveAt,
      lost,
      cls: classify(packet),
      label: summarize(packet),
    };
    this.inFlight.set(packet.id, { flight, packet });
    this.schedule(arriveAt, () => this.deliver(to, packet, flight));
  }

  private deliver(nodeId: string, packet: Packet, flight: InFlight): void {
    const current = this.inFlight.get(packet.id);
    if (current?.flight === flight) this.inFlight.delete(packet.id);
    const link = this.links.get(flight.linkId)!;
    const node = this.node(nodeId);

    if (flight.lost || !link.up) {
      this.emit("engine", "link", "warn", `Packet lost on ${this.linkName(link)}`, {
        link: link.id,
        src: packet.src,
        dst: packet.dst,
        proto: packet.payload.protocol.toLowerCase(),
        reason: flight.lost ? "loss" : "link-down",
      });
      return;
    }

    if (node.ip === packet.dst) {
      this.receive(node, packet);
      return;
    }

    if (node.kind !== "router" && node.kind !== "firewall") return;

    if (node.kind === "firewall" && !this.filter(node, flight.from, packet)) return;

    // Traffic between two machines on the router's own /24 is switched, not routed:
    // the Office Router box also contains the office switch, and switches don't touch TTL.
    if (sameSubnet(packet.src, node.ip) && sameSubnet(packet.dst, node.ip)) {
      this.send(nodeId, packet);
      return;
    }

    const ttl = packet.ttl - 1;
    if (ttl <= 0) {
      this.emit(node.label, "icmp", "warn", `TTL expired for packet to ${packet.dst}, sending time-exceeded`, {
        router: node.ip,
        src: packet.src,
        dst: packet.dst,
      });
      if (packet.payload.protocol === "ICMP") {
        this.send(nodeId, {
          id: this.newPacketId(),
          src: node.ip,
          dst: packet.src,
          ttl: 64,
          size: 56,
          payload: { protocol: "ICMP", type: "time-exceeded", id: packet.payload.id, seq: packet.payload.seq },
        });
      }
      return;
    }
    this.send(nodeId, { ...packet, ttl });
  }

  private receive(node: NetNode, packet: Packet): void {
    const p = packet.payload;
    if (p.protocol === "UDP") {
      const h = this.udp.get(node.id)?.get(p.dstPort);
      if (h) h(packet, p);
      return;
    }
    if (p.protocol === "TCP") {
      this.tcp(node.id).onSegment(packet, p);
      return;
    }
    this.receiveIcmp(node, packet);
  }

  // ------------------------------------------------------------- firewall

  setFirewallRules(rules: FirewallRule[]): void {
    this.firewallRules.splice(0, this.firewallRules.length, ...rules);
    // Kill established flows the new policy would deny (so a block takes effect immediately).
    for (const [key, f] of this.flows) {
      const rule = rules.find((r) => ruleMatches(r, f.direction, f.proto, f.src, f.dst, f.dstPort));
      if (rule?.action === "deny") this.flows.delete(key);
    }
    const fw = [...this.nodes.values()].find((n) => n.kind === "firewall");
    this.emit(fw?.label ?? "Firewall", "firewall", "info", `Firewall policy updated (${rules.length} rules)`, {
      event: "policy_change",
      rules: rules.length,
    });
  }

  private filter(fw: NetNode, cameFrom: string, packet: Packet): boolean {
    const p = packet.payload;
    const proto = p.protocol.toLowerCase();
    const srcPort = p.protocol === "ICMP" ? 0 : p.srcPort;
    const dstPort = p.protocol === "ICMP" ? 0 : p.dstPort;
    const idPart = p.protocol === "ICMP" ? p.id : 0;
    const key = `${proto}|${packet.src}:${srcPort}>${packet.dst}:${dstPort}#${idPart}`;
    const reverse = `${proto}|${packet.dst}:${dstPort}>${packet.src}:${srcPort}#${idPart}`;

    // Established flows pass without re-evaluating the policy (stateful firewall).
    const fwd = this.flows.get(key);
    const rev = this.flows.get(reverse);
    const flow = fwd ?? rev;
    if (flow) {
      if (!flow.ended) {
        if (fwd) flow.bytesOut += packet.size;
        else flow.bytesIn += packet.size;
        if (p.protocol === "TCP" && (p.flags.includes("FIN") || p.flags.includes("RST"))) this.endFlow(fw, flow);
      }
      return true;
    }

    const fromNode = this.node(cameFrom);
    const dstNode = this.nodeByIp(packet.dst);
    const direction = fromNode.zone === "internet" ? "in" : dstNode?.zone === "internet" ? "out" : "internal";
    const rule = this.firewallRules.find((r) => ruleMatches(r, direction, proto, packet.src, packet.dst, dstPort));
    const action = rule?.action ?? "allow";
    const attack: Record<string, boolean> = packet.tag ? { _attack: true } : {};
    const isNew = p.protocol !== "TCP" || (p.flags.includes("SYN") && !p.flags.includes("ACK"));

    if (action === "deny") {
      this.emit(fw.label, "firewall", "warn", `DENY ${proto.toUpperCase()} ${packet.src}:${srcPort} -> ${packet.dst}:${dstPort}`, {
        event: "deny",
        direction,
        proto,
        src: packet.src,
        dst: packet.dst,
        src_port: srcPort,
        dst_port: dstPort,
        rule: rule?.note ?? rule?.id ?? "",
        ...attack,
      });
      return false;
    }

    if (isNew) {
      if (p.protocol !== "TCP") {
        // UDP and ICMP have no teardown, so their state simply expires.
        this.after(30_000, () => this.flows.delete(key));
      }
      this.flows.set(key, {
        key,
        proto,
        src: packet.src,
        dst: packet.dst,
        srcPort,
        dstPort,
        direction,
        start: this.now,
        bytesOut: packet.size,
        bytesIn: 0,
        tag: packet.tag,
        ended: false,
      });
      if (direction !== "internal" || proto === "tcp") {
        this.emit(fw.label, "firewall", "info", `ALLOW ${proto.toUpperCase()} ${packet.src}:${srcPort} -> ${packet.dst}:${dstPort}`, {
          event: "allow",
          direction,
          proto,
          src: packet.src,
          dst: packet.dst,
          src_port: srcPort,
          dst_port: dstPort,
          rule: rule?.note ?? rule?.id ?? "default",
          ...attack,
        });
      }
    }
    return true;
  }

  private endFlow(fw: NetNode, flow: Flow): void {
    flow.ended = true;
    // Keep the closed flow around briefly so the last FIN/ACK packets still pass.
    this.after(5000, () => {
      if (this.flows.get(flow.key) === flow) this.flows.delete(flow.key);
    });
    this.emit(fw.label, "firewall", "info",
      `FLOW END ${flow.src} -> ${flow.dst}:${flow.dstPort} out=${fmtBytes(flow.bytesOut)} in=${fmtBytes(flow.bytesIn)}`,
      {
        event: "flow_end",
        direction: flow.direction,
        proto: flow.proto,
        src: flow.src,
        dst: flow.dst,
        dst_port: flow.dstPort,
        bytes_out: flow.bytesOut,
        bytes_in: flow.bytesIn,
        duration_ms: Math.round(this.now - flow.start),
        ...(flow.tag ? { _attack: true } : {}),
      },
    );
  }

  // ----------------------------------------------------------------- ICMP

  private receiveIcmp(node: NetNode, packet: Packet): void {
    const p = packet.payload;
    if (p.protocol !== "ICMP") return;
    if (p.type === "echo-request") {
      this.send(node.id, {
        id: this.newPacketId(),
        src: node.ip,
        dst: packet.src,
        ttl: 64,
        size: packet.size,
        payload: { protocol: "ICMP", type: "echo-reply", id: p.id, seq: p.seq },
        tag: packet.tag,
      });
      return;
    }
    const session = this.pings.get(p.id);
    const entry = session?.pending.get(p.seq);
    if (!session || !entry || entry.done) return;
    entry.done = true;
    if (p.type === "echo-reply") {
      const rtt = this.now - entry.sentAt;
      session.received++;
      session.rtts.push(rtt);
      this.emit(node.label, "icmp", "info",
        `${packet.size - 20} bytes from ${packet.src}: icmp_seq=${p.seq} ttl=${packet.ttl} time=${rtt.toFixed(1)} ms`,
        { src: packet.src, dst: packet.dst, seq: p.seq, ttl: packet.ttl, rtt_ms: Number(rtt.toFixed(3)) },
      );
    } else if (p.type === "time-exceeded") {
      this.emit(node.label, "icmp", "warn", `From ${packet.src} icmp_seq=${p.seq} Time to live exceeded`, {
        router: packet.src,
        seq: p.seq,
      });
    }
    this.maybeFinishPing(session);
  }

  ping(fromNodeId: string, dstIp: string, opts: PingOptions = {}, onDone?: (r: PingResult) => void): number {
    const { count = 4, intervalMs = 200, timeoutMs = 1000, ttl = 64, size = 84 } = opts;
    const node = this.node(fromNodeId);
    const session: PingSession = {
      id: this.nextPingId++,
      fromNode: fromNodeId,
      dstIp,
      count,
      sent: 0,
      received: 0,
      rtts: [],
      pending: new Map(),
      onDone,
    };
    this.pings.set(session.id, session);
    this.emit(node.label, "icmp", "info", `PING ${dstIp} from ${node.ip}: ${size - 28} data bytes`, {
      src: node.ip,
      dst: dstIp,
      count,
    });
    for (let seq = 0; seq < count; seq++) {
      this.schedule(this.now + seq * intervalMs, () => {
        const entry = { sentAt: this.now, done: false };
        session.pending.set(seq, entry);
        session.sent++;
        const ok = this.send(fromNodeId, {
          id: this.newPacketId(),
          src: node.ip,
          dst: dstIp,
          ttl,
          size,
          payload: { protocol: "ICMP", type: "echo-request", id: session.id, seq },
        });
        if (!ok) {
          entry.done = true;
          this.maybeFinishPing(session);
          return;
        }
        this.after(timeoutMs, () => {
          if (entry.done) return;
          entry.done = true;
          this.emit(node.label, "icmp", "warn", `Request timeout for icmp_seq ${seq}`, { src: node.ip, dst: dstIp, seq });
          this.maybeFinishPing(session);
        });
      });
    }
    return session.id;
  }

  private maybeFinishPing(s: PingSession): void {
    if (s.sent < s.count) return;
    for (const e of s.pending.values()) if (!e.done) return;
    const node = this.node(s.fromNode);
    const lossPct = ((s.count - s.received) / s.count) * 100;
    const avg = s.rtts.length ? s.rtts.reduce((a, b) => a + b, 0) / s.rtts.length : 0;
    this.emit(node.label, "icmp", lossPct === 100 ? "error" : "info",
      `--- ${s.dstIp} ping statistics --- ${s.count} transmitted, ${s.received} received, ` +
        `${lossPct.toFixed(0)}% packet loss` + (s.rtts.length ? `, avg rtt ${avg.toFixed(1)} ms` : ""),
      { event: "ping_summary", src: node.ip, dst: s.dstIp, sent: s.count, received: s.received, loss_pct: lossPct, avg_rtt_ms: Number(avg.toFixed(3)) },
    );
    this.pings.delete(s.id);
    s.onDone?.({
      ip: s.dstIp,
      sent: s.count,
      received: s.received,
      lossPct,
      avgMs: s.rtts.length ? Number(avg.toFixed(3)) : null,
      rtts: s.rtts.map((r) => Number(r.toFixed(3))),
    });
  }

  // ---------------------------------------------------------- live config

  setLink(id: string, patch: Partial<Pick<Link, "latencyMs" | "bandwidthMbps" | "lossRate" | "up">>): void {
    const link = this.links.get(id);
    if (!link) throw new Error(`Unknown link ${id}`);
    const wasUp = link.up;
    Object.assign(link, patch);
    if (patch.up !== undefined && patch.up !== wasUp) {
      this.recomputeRoutes();
      this.emit("engine", "link", link.up ? "info" : "warn",
        `${this.linkName(link)} is ${link.up ? "UP" : "DOWN"}, routes recomputed`, { link: id, up: link.up });
    }
  }

  /** Cut every cable attached to a node (incident response: isolate host). */
  isolate(nodeId: string): void {
    for (const l of this.links.values()) {
      if ((l.a === nodeId || l.b === nodeId) && l.up) this.setLink(l.id, { up: false });
    }
  }

  linkName(l: Link): string {
    return `${this.node(l.a).label} <-> ${this.node(l.b).label}`;
  }

  snapshot(maxPackets = 250): Snapshot {
    const inFlight: InFlight[] = [];
    for (const { flight } of this.inFlight.values()) {
      if (flight.departAt > this.now) continue; // still queued behind other packets
      inFlight.push(flight);
      if (inFlight.length >= maxPackets) break;
    }
    const linkLoad: Record<string, number> = {};
    for (const [id, samples] of this.loadSamples) {
      while (samples.length && samples[0].t < this.now - 1000) samples.shift();
      linkLoad[id] = samples.reduce((a, s) => a + s.bytes, 0);
    }
    return {
      now: this.now,
      inFlight,
      links: Array.from(this.links.values(), (l) => ({ ...l })),
      linkLoad,
    };
  }

  /** Full layer-by-layer breakdown of a packet in flight, for the packet inspector. */
  inspect(packetId: number): { flight: InFlight; layers: Layer[] } | null {
    const entry = this.inFlight.get(packetId);
    if (!entry) return null;
    return { flight: entry.flight, layers: layers(entry.packet) };
  }
}

// ------------------------------------------------------------------ helpers

function ipToInt(ip: string): number {
  return ip.split(".").reduce((a, o) => (a << 8) + (Number(o) & 255), 0) >>> 0;
}

function sameSubnet(a: string, b: string): boolean {
  return a.split(".").slice(0, 3).join(".") === b.split(".").slice(0, 3).join(".");
}

export function ipMatch(ip: string, pattern?: string): boolean {
  if (!pattern || pattern === "any" || pattern === "*") return true;
  if (!pattern.includes("/")) return ip === pattern;
  const [base, bitsStr] = pattern.split("/");
  const bits = Number(bitsStr);
  if (bits === 0) return true;
  const mask = bits >= 32 ? 0xffffffff : (~0 << (32 - bits)) >>> 0;
  return (ipToInt(ip) & mask) === (ipToInt(base) & mask);
}

function ruleMatches(r: FirewallRule, direction: string, proto: string, src: string, dst: string, dstPort: number): boolean {
  if (r.direction !== "any" && r.direction !== direction) return false;
  if (r.proto !== "any" && r.proto !== proto) return false;
  if (!ipMatch(src, r.src)) return false;
  if (!ipMatch(dst, r.dst)) return false;
  if (r.dstPort !== undefined && r.dstPort !== dstPort) return false;
  return true;
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function classify(packet: Packet): PacketClass {
  const p = packet.payload;
  if (p.protocol === "ICMP") return "icmp";
  if (p.protocol === "UDP") return "dns";
  const ports = [p.srcPort, p.dstPort];
  if (ports.includes(22)) return "ssh";
  if (ports.includes(8080)) return "mcp";
  if (ports.includes(80) || ports.includes(443)) return "http";
  return "tcp";
}

function summarize(packet: Packet): string {
  const p = packet.payload;
  if (p.protocol === "ICMP") return `ICMP ${p.type} seq=${p.seq}`;
  if (p.protocol === "UDP") {
    const d = p.app as { kind: string; qr?: string; qname?: string; answer?: string };
    return d.qr === "query" ? `DNS query ${d.qname}` : `DNS answer ${d.qname} = ${d.answer ?? "NXDOMAIN"}`;
  }
  const flags = p.flags.join(",");
  if (p.app?.kind === "HTTP") {
    return p.app.dir === "request" ? `HTTP ${p.app.method} ${p.app.path}` : `HTTP ${p.app.status}`;
  }
  if (p.app?.kind === "SSH") return p.app.dir === "auth" ? `SSH login ${p.app.user}` : `SSH ${p.app.ok ? "OK" : "denied"}`;
  return `TCP [${flags}] ${p.srcPort} -> ${p.dstPort}${p.len ? ` len=${p.len}` : ""}`;
}

export function layers(packet: Packet): Layer[] {
  const out: Layer[] = [
    { name: "IPv4", fields: { src: packet.src, dst: packet.dst, ttl: packet.ttl, total_length: packet.size } },
  ];
  const p = packet.payload;
  if (p.protocol === "ICMP") {
    out.push({ name: "ICMP", fields: { type: p.type, identifier: p.id, sequence: p.seq } });
    return out;
  }
  if (p.protocol === "UDP") {
    out.push({ name: "UDP", fields: { src_port: p.srcPort, dst_port: p.dstPort } });
  } else {
    out.push({
      name: "TCP",
      fields: { src_port: p.srcPort, dst_port: p.dstPort, flags: p.flags.join(" "), seq: p.seq, ack: p.ack, payload_bytes: p.len },
    });
  }
  const app = p.app;
  if (!app) return out;
  if (app.kind === "DNS") {
    out.push({
      name: "DNS",
      fields: { id: app.id, type: app.qr, qname: app.qname, qtype: app.qtype, ...(app.answer ? { answer: app.answer } : {}), ...(app.rcode ? { rcode: app.rcode } : {}) },
    });
  } else if (app.kind === "HTTP") {
    if (app.dir === "request") {
      out.push({ name: "HTTP", fields: { method: app.method, host: app.host, path: app.path, user_agent: app.userAgent, body_bytes: app.bodyBytes } });
    } else {
      out.push({ name: "HTTP", fields: { status: app.status, body_bytes: app.bodyBytes } });
    }
    const body = app.body as { jsonrpc?: string; method?: string; params?: unknown; result?: unknown } | undefined;
    if (body?.jsonrpc) {
      const fields: Layer["fields"] = { jsonrpc: body.jsonrpc };
      if (body.method) fields.method = body.method;
      if (body.params !== undefined) fields.params = JSON.stringify(body.params).slice(0, 400);
      if (body.result !== undefined) fields.result = JSON.stringify(body.result).slice(0, 400);
      out.push({ name: "MCP (JSON-RPC)", fields });
    }
  } else if (app.kind === "SSH") {
    out.push({ name: "SSH", fields: app.dir === "auth" ? { user: app.user, auth: "password" } : { result: app.ok ? "success" : "failure" } });
  }
  return out;
}
