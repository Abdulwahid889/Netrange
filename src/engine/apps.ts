import type { Simulation } from "./simulation";
import { fmtBytes } from "./simulation";
import type { TcpConn } from "./tcp";
import type { AppMessage, DnsMessage, HttpRequest, HttpResponse, Packet } from "./types";

// Application-layer services that run on top of the TCP/UDP stack:
// DNS (server, forwarder, resolver), HTTP (server, client), SSH auth, MCP.

const attackFields = (tag?: string): Record<string, boolean> => (tag ? { _attack: true } : {});
const isIp = (s: string) => /^\d+\.\d+\.\d+\.\d+$/.test(s);

// ===================================================================== DNS

export interface ForwardZone {
  suffix: string;
  upstream: string;
}

export class DnsServer {
  readonly records = new Map<string, string>();
  readonly forwardZones: ForwardZone[] = [];
  private pending = new Map<number, { client: string; clientPort: number; query: DnsMessage; tag?: string }>();
  private nextUpstreamId = 1;
  private upstreamPort: number;

  constructor(
    private sim: Simulation,
    private nodeId: string,
    records: Record<string, string>,
  ) {
    for (const [k, v] of Object.entries(records)) this.records.set(k, v);
    sim.bindUdp(nodeId, 53, (packet, p) => {
      if (p.app.kind === "DNS" && p.app.qr === "query") this.onQuery(packet, p.srcPort, p.app);
    });
    this.upstreamPort = sim.allocPort(nodeId);
    sim.bindUdp(nodeId, this.upstreamPort, (_packet, p) => {
      if (p.app.kind === "DNS" && p.app.qr === "response") this.onUpstreamAnswer(p.app);
    });
  }

  private get ip(): string {
    return this.sim.node(this.nodeId).ip;
  }

  private onQuery(packet: Packet, srcPort: number, q: DnsMessage): void {
    const name = q.qname.toLowerCase();
    const zone = this.forwardZones.find((z) => name === z.suffix || name.endsWith(`.${z.suffix}`));
    if (zone) {
      const id = this.nextUpstreamId++;
      this.pending.set(id, { client: packet.src, clientPort: srcPort, query: q, tag: packet.tag });
      sendUdp(this.sim, this.nodeId, zone.upstream, this.upstreamPort, 53, { ...q, id }, packet.tag);
      this.sim.after(1500, () => {
        const p = this.pending.get(id);
        if (!p) return;
        this.pending.delete(id);
        this.answer(p.client, p.clientPort, p.query, undefined, "SERVFAIL", zone.upstream, p.tag);
      });
      return;
    }
    const answer = this.records.get(name);
    this.answer(packet.src, srcPort, q, answer, answer ? "NOERROR" : "NXDOMAIN", undefined, packet.tag);
  }

  private onUpstreamAnswer(a: DnsMessage): void {
    const p = this.pending.get(a.id);
    if (!p) return;
    this.pending.delete(a.id);
    const zone = this.forwardZones.find((z) => p.query.qname.endsWith(z.suffix));
    this.answer(p.client, p.clientPort, p.query, a.answer, a.rcode ?? "NOERROR", zone?.upstream, p.tag);
  }

  private answer(client: string, port: number, q: DnsMessage, answer: string | undefined, rcode: DnsMessage["rcode"], upstream: string | undefined, tag?: string): void {
    const labels = q.qname.split(".");
    this.sim.emit(this.sim.node(this.nodeId).label, "dns", rcode === "NOERROR" ? "info" : "warn",
      `${client} query A ${q.qname} -> ${answer ?? rcode}${upstream ? ` (forwarded to ${upstream})` : ""}`,
      {
        event: "query",
        client,
        qname: q.qname,
        qlen: q.qname.length,
        longest_label: Math.max(...labels.map((l) => l.length)),
        rcode: rcode ?? "NOERROR",
        answer: answer ?? "",
        upstream: upstream ?? "",
        ...attackFields(tag),
      },
    );
    sendUdp(this.sim, this.nodeId, client, 53, port, { ...q, qr: "response", answer, rcode }, tag);
  }
}

/** A DNS server we don't own (no logs), answering every name in its zone. */
export function authoritativeDns(sim: Simulation, nodeId: string, answer: string): void {
  sim.bindUdp(nodeId, 53, (packet, p) => {
    if (p.app.kind !== "DNS" || p.app.qr !== "query") return;
    sendUdp(sim, nodeId, packet.src, 53, p.srcPort, { ...p.app, qr: "response", answer, rcode: "NOERROR" }, packet.tag);
  });
}

function sendUdp(sim: Simulation, nodeId: string, dst: string, srcPort: number, dstPort: number, app: AppMessage, tag?: string): void {
  const size = 28 + (app.kind === "DNS" ? 16 + app.qname.length + (app.answer ? 16 : 0) : 64);
  sim.send(nodeId, {
    id: sim.newPacketId(),
    src: sim.node(nodeId).ip,
    dst,
    ttl: 64,
    size,
    payload: { protocol: "UDP", srcPort, dstPort, app },
    tag,
  });
}

const dnsCaches = new WeakMap<Simulation, Map<string, Map<string, { ip: string; expires: number }>>>();
let dnsQueryId = 1;

export function resolve(
  sim: Simulation,
  nodeId: string,
  name: string,
  server: string,
  cb: (ip: string | null, err?: string) => void,
  opts: { tag?: string; noCache?: boolean } = {},
): void {
  if (isIp(name)) return cb(name);
  let perSim = dnsCaches.get(sim);
  if (!perSim) dnsCaches.set(sim, (perSim = new Map()));
  let cache = perSim.get(nodeId);
  if (!cache) perSim.set(nodeId, (cache = new Map()));
  const hit = cache.get(name);
  if (hit && hit.expires > sim.now && !opts.noCache) return cb(hit.ip);

  const port = sim.allocPort(nodeId);
  const id = dnsQueryId++;
  let done = false;
  let tries = 0;
  const finish = (ip: string | null, err?: string) => {
    if (done) return;
    done = true;
    sim.unbindUdp(nodeId, port);
    cb(ip, err);
  };
  sim.bindUdp(nodeId, port, (_packet, p) => {
    if (p.app.kind !== "DNS" || p.app.id !== id) return;
    if (p.app.answer) {
      cache!.set(name, { ip: p.app.answer, expires: sim.now + 30_000 });
      finish(p.app.answer);
    } else {
      finish(null, p.app.rcode === "SERVFAIL" ? "DNS server failure" : `could not resolve host ${name}`);
    }
  });
  const attempt = () => {
    if (done) return;
    if (tries >= 2) return finish(null, "DNS timeout");
    tries++;
    sendUdp(sim, nodeId, server, port, 53, { kind: "DNS", id, qr: "query", qname: name, qtype: "A" }, opts.tag);
    sim.after(1000, attempt);
  };
  attempt();
}

// ==================================================================== HTTP

export interface HttpReply {
  status: number;
  body?: unknown;
  bodyBytes: number;
}

export type HttpHandler = (req: HttpRequest, ctx: { src: string; conn: TcpConn }) => HttpReply;

export function httpServer(sim: Simulation, nodeId: string, port: number, handler: HttpHandler, opts: { log?: boolean } = {}): void {
  const log = opts.log ?? true;
  sim.tcp(nodeId).listen(port, (conn) => {
    conn.handlers.onMessage = (c, app) => {
      if (app.kind !== "HTTP" || app.dir !== "request") return;
      const reply = handler(app, { src: c.remoteIp, conn: c });
      const res: HttpResponse = { kind: "HTTP", dir: "response", status: reply.status, body: reply.body, bodyBytes: reply.bodyBytes };
      c.send(res, 200 + reply.bodyBytes);
      if (log) {
        sim.emit(sim.node(nodeId).label, "http", reply.status >= 400 ? "warn" : "info",
          `${c.remoteIp} "${app.method} ${app.path}" ${reply.status} ${fmtBytes(reply.bodyBytes)} "${app.userAgent}"`,
          {
            event: "request",
            src: c.remoteIp,
            method: app.method,
            host: app.host,
            path: app.path,
            status: reply.status,
            bytes_in: app.bodyBytes,
            bytes_out: reply.bodyBytes,
            user_agent: app.userAgent,
            ...attackFields(c.tag),
          },
        );
      }
    };
  });
}

export interface HttpClientOptions {
  host: string;
  port?: number;
  method?: string;
  path?: string;
  body?: unknown;
  bodyBytes?: number;
  userAgent?: string;
  tag?: string;
  dnsServer: string;
  /** Emit a client-side result log (browser/endpoint telemetry). */
  log?: boolean;
}

export function httpRequest(
  sim: Simulation,
  nodeId: string,
  o: HttpClientOptions,
  cb: (res: HttpResponse | null, err?: string) => void = () => {},
): void {
  const node = sim.node(nodeId);
  const started = sim.now;
  const port = o.port ?? 80;
  const method = o.method ?? "GET";
  const path = o.path ?? "/";
  const url = `http://${o.host}${port === 80 ? "" : `:${port}`}${path}`;
  const log = o.log ?? false;
  const report = (res: HttpResponse | null, err?: string) => {
    if (log) {
      sim.emit(node.label, "http", res && res.status < 400 ? "info" : "error",
        res
          ? `${method} ${url} -> ${res.status} (${fmtBytes(res.bodyBytes)} in ${(sim.now - started).toFixed(0)} ms)`
          : `${method} ${url} failed: ${err}`,
        {
          event: "client_result",
          node: node.ip,
          host: o.host,
          method,
          path,
          status: res?.status ?? 0,
          error: err ?? "",
          duration_ms: Math.round(sim.now - started),
          ...attackFields(o.tag),
        },
      );
    }
    cb(res, err);
  };

  resolve(sim, nodeId, o.host, o.dnsServer, (ip, err) => {
    if (!ip) return report(null, err);
    let response: HttpResponse | null = null;
    const req: HttpRequest = {
      kind: "HTTP",
      dir: "request",
      method,
      host: o.host,
      path,
      userAgent: o.userAgent ?? "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0",
      body: o.body,
      bodyBytes: o.bodyBytes ?? 0,
    };
    sim.tcp(nodeId).connect(ip, port, {
      onOpen: (c) => c.send(req, 300 + req.bodyBytes),
      onMessage: (c, app) => {
        if (app.kind === "HTTP" && app.dir === "response") {
          response = app;
          c.close();
          report(app);
        }
      },
      onFail: (_c, reason) => {
        if (response) return;
        report(null, reason === "refused" ? "connection refused" : reason === "unreachable" ? "no route to host" : "connection timed out");
      },
    }, o.tag);
  }, { tag: o.tag });
}

// ===================================================================== SSH

export function sshServer(sim: Simulation, nodeId: string, users: Record<string, string>): void {
  sim.tcp(nodeId).listen(22, (conn) => {
    conn.handlers.onMessage = (c, app) => {
      if (app.kind !== "SSH" || app.dir !== "auth") return;
      const ok = users[app.user] === app.password;
      c.send({ kind: "SSH", dir: "result", ok }, 120);
      sim.emit(sim.node(nodeId).label, "auth", ok ? "info" : "warn",
        `sshd: ${ok ? "Accepted" : "Failed"} password for ${app.user} from ${c.remoteIp} port ${c.remotePort}`,
        { event: "login", service: "sshd", src: c.remoteIp, src_port: c.remotePort, user: app.user, result: ok ? "success" : "failure", ...attackFields(c.tag) },
      );
    };
  });
}

export function sshLogin(
  sim: Simulation,
  nodeId: string,
  ip: string,
  user: string,
  password: string,
  cb: (ok: boolean | null) => void = () => {},
  tag?: string,
): void {
  sim.tcp(nodeId).connect(ip, 22, {
    onOpen: (c) => c.send({ kind: "SSH", dir: "auth", user, password }, 180),
    onMessage: (c, app) => {
      if (app.kind === "SSH" && app.dir === "result") {
        c.close();
        cb(app.ok);
      }
    },
    onFail: () => cb(null),
  }, tag);
}

// ===================================================================== MCP

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handler: (args: Record<string, unknown>) => string;
}

export function mcpServer(sim: Simulation, nodeId: string, port: number, name: string, tools: McpTool[], opts: { log?: boolean } = {}): void {
  httpServer(sim, nodeId, port, (req) => {
    if (req.path !== "/mcp" || req.method !== "POST") return { status: 404, bodyBytes: 60 };
    const rpc = req.body as { jsonrpc: string; id: number; method: string; params?: Record<string, unknown> };
    let result: unknown;
    if (rpc.method === "initialize") {
      result = { protocolVersion: "2026-07-28", serverInfo: { name, version: "1.0.0" }, capabilities: { tools: {} } };
    } else if (rpc.method === "tools/list") {
      result = { tools: tools.map(({ name: n, description, inputSchema }) => ({ name: n, description, inputSchema })) };
    } else if (rpc.method === "tools/call") {
      const tool = tools.find((t) => t.name === rpc.params?.name);
      const text = tool ? tool.handler((rpc.params?.arguments as Record<string, unknown>) ?? {}) : `Unknown tool ${String(rpc.params?.name)}`;
      result = { content: [{ type: "text", text }], isError: !tool };
    } else {
      return { status: 200, body: { jsonrpc: "2.0", id: rpc.id, error: { code: -32601, message: "Method not found" } }, bodyBytes: 90 };
    }
    const body = { jsonrpc: "2.0", id: rpc.id, result };
    return { status: 200, body, bodyBytes: JSON.stringify(body).length };
  }, opts);
}

let rpcId = 1;

export function mcpRequest(
  sim: Simulation,
  nodeId: string,
  host: string,
  method: string,
  params: Record<string, unknown> | undefined,
  dnsServer: string,
  cb: (result: unknown, err?: string) => void,
  tag?: string,
): void {
  const body = { jsonrpc: "2.0", id: rpcId++, method, ...(params ? { params } : {}) };
  httpRequest(sim, nodeId, {
    host,
    port: 8080,
    method: "POST",
    path: "/mcp",
    body,
    bodyBytes: JSON.stringify(body).length,
    userAgent: "netrange-agent/1.0 (mcp-client)",
    dnsServer,
    tag,
  }, (res, err) => {
    if (!res) return cb(null, err);
    const b = res.body as { result?: unknown; error?: { message: string } } | undefined;
    if (b?.error) return cb(null, b.error.message);
    cb(b?.result ?? null);
  });
}
