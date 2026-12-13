import type { Simulation } from "./simulation";
import type { AppMessage, Packet, TcpFlag, TcpPayload } from "./types";

// A simplified but honest TCP:
// - 3-way handshake (SYN, SYN-ACK, ACK) with SYN retransmits
// - byte sequence numbers, cumulative ACKs, MSS segmentation
// - retransmission timers with exponential backoff
// - out-of-order buffering and in-order delivery
// - RST for closed ports, FIN teardown
// Not modelled yet: congestion control, flow-control windows, TIME_WAIT.

const MSS = 1460;
const HEADER_BYTES = 40; // 20 IP + 20 TCP

export interface TcpHandlers {
  onOpen?: (c: TcpConn) => void;
  onMessage?: (c: TcpConn, app: AppMessage) => void;
  onClose?: (c: TcpConn) => void;
  onFail?: (c: TcpConn, reason: "refused" | "timeout" | "reset" | "unreachable") => void;
}

type State = "SYN_SENT" | "SYN_RCVD" | "ESTABLISHED" | "FIN_WAIT" | "CLOSED";

interface Outstanding {
  seq: number;
  len: number;
  flags: TcpFlag[];
  app?: AppMessage;
  tries: number;
  token: number;
  firstSentAt: number;
}

export class TcpConn {
  state: State = "CLOSED";
  sndNext = 0;
  rcvNext = 0;
  srtt?: number;
  handlers: TcpHandlers = {};
  readonly key: string;
  /** Anything else a service wants to remember about this connection. */
  meta: Record<string, unknown> = {};

  outstanding = new Map<number, Outstanding>();
  ooo = new Map<number, TcpPayload>();
  private synTries = 0;
  private synSentAt = 0;
  private finTries = 0;
  private tokenSeq = 0;

  constructor(
    readonly stack: TcpStack,
    readonly localIp: string,
    readonly localPort: number,
    readonly remoteIp: string,
    readonly remotePort: number,
    readonly tag?: string,
  ) {
    this.key = `${localPort}|${remoteIp}:${remotePort}`;
  }

  private get sim(): Simulation {
    return this.stack.sim;
  }

  /** Bytes still waiting for an ACK. */
  get inFlightBytes(): number {
    let n = 0;
    for (const o of this.outstanding.values()) n += o.len;
    return n;
  }

  rto(): number {
    const base = Math.max(300, 3 * (this.srtt ?? 100));
    // Allow for the time big transfers spend queued behind each other.
    return base + ((this.inFlightBytes * 8) / 10e6) * 1000;
  }

  // ------------------------------------------------------------ client side

  startConnect(): void {
    this.state = "SYN_SENT";
    this.sndNext = 1000 + Math.floor(this.sim.rng() * 1e6);
    this.sendSyn();
  }

  private sendSyn(): void {
    this.synTries++;
    this.synSentAt = this.sim.now;
    this.stack.segment(this, ["SYN"], this.sndNext, 0, 0);
    const timeout = 600 * 2 ** (this.synTries - 1);
    this.sim.after(timeout, () => {
      if (this.state !== "SYN_SENT") return;
      if (this.synTries >= 3) {
        this.fail("timeout");
        return;
      }
      this.sendSyn();
    });
  }

  // ------------------------------------------------------------------ data

  /** Send one application message of `bytes` bytes, split into MSS-sized segments. */
  send(app: AppMessage, bytes: number): void {
    if (this.state !== "ESTABLISHED") return;
    let remaining = Math.max(1, Math.round(bytes));
    while (remaining > 0) {
      const len = Math.min(MSS, remaining);
      remaining -= len;
      const last = remaining === 0;
      const seg: Outstanding = {
        seq: this.sndNext,
        len,
        flags: last ? ["PSH", "ACK"] : ["ACK"],
        app: last ? app : undefined,
        tries: 0,
        token: 0,
        firstSentAt: this.sim.now,
      };
      this.sndNext += len;
      this.outstanding.set(seg.seq, seg);
      this.transmitData(seg);
    }
  }

  private transmitData(seg: Outstanding): void {
    seg.tries++;
    seg.token = ++this.tokenSeq;
    const token = seg.token;
    this.stack.segment(this, seg.flags, seg.seq, this.rcvNext, seg.len, seg.app);
    const timeout = this.rto() * 2 ** (seg.tries - 1);
    this.sim.after(timeout, () => {
      const cur = this.outstanding.get(seg.seq);
      if (!cur || cur.token !== token || this.state === "CLOSED") return;
      if (seg.tries >= 6) {
        this.fail("timeout");
        return;
      }
      this.stack.log("warn", `Retransmitting segment seq=${seg.seq} to ${this.remoteIp}:${this.remotePort} (attempt ${seg.tries + 1})`, {
        event: "retransmit",
        src: this.localIp,
        dst: this.remoteIp,
        dst_port: this.remotePort,
        seq: seg.seq,
        attempt: seg.tries + 1,
        ...(this.tag ? { _attack: true } : {}),
      });
      this.transmitData(seg);
    });
  }

  close(): void {
    if (this.state !== "ESTABLISHED") return;
    this.state = "FIN_WAIT";
    this.sendFin();
  }

  private sendFin(): void {
    this.finTries++;
    this.stack.segment(this, ["FIN", "ACK"], this.sndNext, this.rcvNext, 0);
    this.sim.after(this.rto(), () => {
      if (this.state !== "FIN_WAIT") return;
      if (this.finTries >= 3) this.finish();
      else this.sendFin();
    });
  }

  /** Tear down immediately with a RST (port scanners do this after a SYN-ACK). */
  abort(): void {
    if (this.state === "CLOSED") return;
    this.stack.segment(this, ["RST"], this.sndNext, 0, 0);
    this.state = "CLOSED";
    this.stack.remove(this);
  }

  // --------------------------------------------------------------- receive

  onSegment(p: TcpPayload): void {
    const f = p.flags;

    if (f.includes("RST")) {
      this.fail(this.state === "SYN_SENT" ? "refused" : "reset");
      return;
    }

    if (this.state === "SYN_SENT") {
      if (f.includes("SYN") && f.includes("ACK") && p.ack === this.sndNext + 1) {
        this.sndNext += 1;
        this.rcvNext = p.seq + 1;
        this.srtt = this.sim.now - this.synSentAt;
        this.state = "ESTABLISHED";
        this.stack.segment(this, ["ACK"], this.sndNext, this.rcvNext, 0);
        this.handlers.onOpen?.(this);
      }
      return;
    }

    if (this.state === "SYN_RCVD") {
      if (f.includes("SYN")) {
        // Our SYN-ACK was lost; the client retried. Answer again.
        this.stack.segment(this, ["SYN", "ACK"], this.sndNext - 1, this.rcvNext, 0);
        return;
      }
      if (f.includes("ACK") && p.ack >= this.sndNext) {
        this.state = "ESTABLISHED";
        this.stack.accept(this);
      } else {
        return;
      }
    }

    if (f.includes("ACK")) this.processAck(p.ack);

    if (p.len > 0) this.processData(p);

    if (f.includes("FIN")) {
      if (this.state === "FIN_WAIT") {
        this.finish();
      } else if (this.state === "ESTABLISHED") {
        this.rcvNext = p.seq + 1;
        this.stack.segment(this, ["FIN", "ACK"], this.sndNext, this.rcvNext, 0);
        this.finish();
      }
    }
  }

  private processAck(ack: number): void {
    for (const [seq, o] of this.outstanding) {
      if (seq + o.len <= ack) {
        if (o.tries === 1) {
          const sample = this.sim.now - o.firstSentAt;
          this.srtt = this.srtt === undefined ? sample : 0.875 * this.srtt + 0.125 * sample;
        }
        this.outstanding.delete(seq);
      }
    }
  }

  private processData(p: TcpPayload): void {
    if (p.seq === this.rcvNext) {
      this.accept(p);
      while (this.ooo.has(this.rcvNext)) {
        const next = this.ooo.get(this.rcvNext)!;
        this.ooo.delete(this.rcvNext);
        this.accept(next);
      }
    } else if (p.seq > this.rcvNext) {
      this.ooo.set(p.seq, p);
    }
    // Always acknowledge what we have (duplicates and gaps get a duplicate ACK).
    if (this.state !== "CLOSED") this.stack.segment(this, ["ACK"], this.sndNext, this.rcvNext, 0);
  }

  private accept(p: TcpPayload): void {
    this.rcvNext += p.len;
    if (p.app) this.handlers.onMessage?.(this, p.app);
  }

  private finish(): void {
    if (this.state === "CLOSED") return;
    this.state = "CLOSED";
    this.stack.remove(this);
    this.handlers.onClose?.(this);
  }

  fail(reason: "refused" | "timeout" | "reset" | "unreachable"): void {
    if (this.state === "CLOSED") return;
    this.state = "CLOSED";
    this.stack.remove(this);
    this.handlers.onFail?.(this, reason);
  }
}

export class TcpStack {
  private conns = new Map<string, TcpConn>();
  private listeners = new Map<number, (c: TcpConn) => void>();

  constructor(
    readonly sim: Simulation,
    readonly nodeId: string,
  ) {}

  private get ip(): string {
    return this.sim.node(this.nodeId).ip;
  }

  log(level: "info" | "warn" | "error", message: string, fields: Record<string, string | number | boolean>): void {
    if (this.sim.quiet.has(this.nodeId)) return;
    this.sim.emit(this.sim.node(this.nodeId).label, "tcp", level, message, fields);
  }

  listen(port: number, onAccept: (c: TcpConn) => void): void {
    this.listeners.set(port, onAccept);
  }

  connect(dstIp: string, dstPort: number, handlers: TcpHandlers, tag?: string): TcpConn {
    const c = new TcpConn(this, this.ip, this.sim.allocPort(this.nodeId), dstIp, dstPort, tag);
    c.handlers = handlers;
    this.conns.set(c.key, c);
    c.startConnect();
    return c;
  }

  remove(c: TcpConn): void {
    if (this.conns.get(c.key) === c) this.conns.delete(c.key);
  }

  accept(c: TcpConn): void {
    const onAccept = this.listeners.get(c.localPort);
    onAccept?.(c);
    c.handlers.onOpen?.(c);
  }

  segment(c: TcpConn, flags: TcpFlag[], seq: number, ack: number, len: number, app?: AppMessage): void {
    const packet: Packet = {
      id: this.sim.newPacketId(),
      src: c.localIp,
      dst: c.remoteIp,
      ttl: 64,
      size: HEADER_BYTES + len,
      payload: { protocol: "TCP", srcPort: c.localPort, dstPort: c.remotePort, flags, seq, ack, len, app },
      tag: c.tag,
    };
    if (!this.sim.send(this.nodeId, packet) && c.state === "SYN_SENT") {
      this.sim.after(0, () => c.fail("unreachable"));
    }
  }

  onSegment(packet: Packet, p: TcpPayload): void {
    const key = `${p.dstPort}|${packet.src}:${p.srcPort}`;
    const existing = this.conns.get(key);
    if (existing) {
      existing.onSegment(p);
      return;
    }

    const isSyn = p.flags.includes("SYN") && !p.flags.includes("ACK");
    if (!isSyn) {
      if (!p.flags.includes("RST")) this.rst(packet, p);
      return;
    }

    const attack: Record<string, boolean> = packet.tag ? { _attack: true } : {};
    if (!this.listeners.has(p.dstPort)) {
      this.log("warn", `Connection refused: ${packet.src}:${p.srcPort} -> port ${p.dstPort} (closed)`, {
        event: "refused",
        src: packet.src,
        dst: packet.dst,
        dst_port: p.dstPort,
        ...attack,
      });
      this.rst(packet, p);
      return;
    }

    const c = new TcpConn(this, this.ip, p.dstPort, packet.src, p.srcPort, packet.tag);
    c.state = "SYN_RCVD";
    c.rcvNext = p.seq + 1;
    c.sndNext = 5000 + Math.floor(this.sim.rng() * 1e6) + 1;
    this.conns.set(c.key, c);
    this.log("info", `Connection from ${packet.src}:${p.srcPort} to port ${p.dstPort}`, {
      event: "accept",
      src: packet.src,
      dst: packet.dst,
      dst_port: p.dstPort,
      ...attack,
    });
    this.segment(c, ["SYN", "ACK"], c.sndNext - 1, c.rcvNext, 0);
  }

  private rst(packet: Packet, p: TcpPayload): void {
    this.sim.send(this.nodeId, {
      id: this.sim.newPacketId(),
      src: this.ip,
      dst: packet.src,
      ttl: 64,
      size: HEADER_BYTES,
      payload: { protocol: "TCP", srcPort: p.dstPort, dstPort: p.srcPort, flags: ["RST", "ACK"], seq: 0, ack: p.seq + 1, len: 0 },
      tag: packet.tag,
    });
  }
}
