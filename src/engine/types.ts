// Core data types for the NetRange simulation engine.
// The engine has zero UI code: everything here is plain data so it can run
// in a Web Worker, in tests, or on a server.

export type NodeKind = "host" | "router" | "firewall" | "server" | "external";
export type Zone = "lan" | "dmz" | "internet";

export interface NetNode {
  id: string;
  kind: NodeKind;
  label: string;
  /** Simplification: one IP per node (real routers have one per interface). */
  ip: string;
  zone: Zone;
  /** Position on the map, in a 1000 x 560 coordinate space. */
  x: number;
  y: number;
  /** Short note shown in the UI, e.g. "nginx :80, sshd :22". */
  role?: string;
}

export interface Link {
  id: string;
  a: string;
  b: string;
  /** One-way propagation delay in milliseconds. */
  latencyMs: number;
  /** Decides serialization delay: how long it takes to put a packet on the wire. */
  bandwidthMbps: number;
  /** Chance (0..1) that a packet crossing this link is lost. */
  lossRate: number;
  up: boolean;
}

export interface Topology {
  nodes: NetNode[];
  links: Link[];
}

// ------------------------------------------------------------------ packets

export type IcmpType = "echo-request" | "echo-reply" | "time-exceeded" | "dest-unreachable";
export type TcpFlag = "SYN" | "ACK" | "FIN" | "RST" | "PSH";

export interface DnsMessage {
  kind: "DNS";
  id: number;
  qr: "query" | "response";
  qname: string;
  qtype: "A";
  answer?: string;
  rcode?: "NOERROR" | "NXDOMAIN" | "SERVFAIL";
}

export interface HttpRequest {
  kind: "HTTP";
  dir: "request";
  method: string;
  host: string;
  path: string;
  userAgent: string;
  body?: unknown;
  bodyBytes: number;
}

export interface HttpResponse {
  kind: "HTTP";
  dir: "response";
  status: number;
  body?: unknown;
  bodyBytes: number;
}

export interface SshAuth {
  kind: "SSH";
  dir: "auth";
  user: string;
  password: string;
}

export interface SshResult {
  kind: "SSH";
  dir: "result";
  ok: boolean;
}

export type AppMessage = DnsMessage | HttpRequest | HttpResponse | SshAuth | SshResult;

export interface IcmpPayload {
  protocol: "ICMP";
  type: IcmpType;
  id: number;
  seq: number;
}

export interface UdpPayload {
  protocol: "UDP";
  srcPort: number;
  dstPort: number;
  app: AppMessage;
}

export interface TcpPayload {
  protocol: "TCP";
  srcPort: number;
  dstPort: number;
  flags: TcpFlag[];
  seq: number;
  ack: number;
  /** Bytes of application data in this segment. */
  len: number;
  /** Set on the last segment of an application message. */
  app?: AppMessage;
}

export type Payload = IcmpPayload | UdpPayload | TcpPayload;

export interface Packet {
  id: number;
  src: string;
  dst: string;
  ttl: number;
  /** Total bytes on the wire. */
  size: number;
  payload: Payload;
  /** Hidden marker used for grading only. Never shown to players or rules. */
  tag?: string;
}

/** What the UI colours a packet by. */
export type PacketClass = "icmp" | "tcp" | "dns" | "http" | "mcp" | "ssh";

/** A packet currently travelling across one link. The UI animates these. */
export interface InFlight {
  packetId: number;
  linkId: string;
  from: string;
  to: string;
  departAt: number;
  arriveAt: number;
  lost: boolean;
  cls: PacketClass;
  label: string;
}

export interface Layer {
  name: string;
  fields: Record<string, string | number | boolean>;
}

// ---------------------------------------------------------------- firewall

export interface FirewallRule {
  id: string;
  action: "allow" | "deny";
  /** in = arriving from the internet side, out = leaving toward it. */
  direction: "in" | "out" | "any";
  proto: "any" | "tcp" | "udp" | "icmp";
  src?: string; // IP or CIDR
  dst?: string; // IP or CIDR
  dstPort?: number;
  note?: string;
}

// --------------------------------------------------------------- telemetry

export type TelemetryLevel = "info" | "warn" | "error";
export type TelemetryCategory =
  | "icmp"
  | "link"
  | "routing"
  | "engine"
  | "tcp"
  | "dns"
  | "http"
  | "auth"
  | "mcp"
  | "firewall"
  | "response";

/**
 * Structured log event. Every field is something a detection rule can match on.
 * Fields starting with "_" are hidden from players and rules (used for grading).
 */
export interface TelemetryEvent {
  id: number;
  t: number;
  source: string;
  category: TelemetryCategory;
  level: TelemetryLevel;
  message: string;
  fields: Record<string, string | number | boolean>;
}

export interface Snapshot {
  now: number;
  inFlight: InFlight[];
  links: Link[];
  /** Bytes per second over the last simulated second, per link. */
  linkLoad: Record<string, number>;
}

export interface PingOptions {
  count?: number;
  intervalMs?: number;
  timeoutMs?: number;
  ttl?: number;
  size?: number;
}
