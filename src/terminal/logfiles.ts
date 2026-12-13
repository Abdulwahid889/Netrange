import type { TelemetryEvent } from "../engine/types";

// Turns the engine's structured telemetry into the plain-text log files a real
// analyst would grep: syslog-style auth logs, firewall kernel logs, DNS query
// logs, nginx access logs, and a JSON-lines MCP gateway log.

const BASE = Date.UTC(2026, 11, 13, 9, 0, 0); // shift starts 09:00:00 UTC
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number, w = 2) => String(n).padStart(w, "0");

function syslogTime(t: number): string {
  const d = new Date(BASE + t);
  return `${MONTHS[d.getUTCMonth()]} ${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

function apacheTime(t: number): string {
  const d = new Date(BASE + t);
  return `${pad(d.getUTCDate())}/${MONTHS[d.getUTCMonth()]}/${d.getUTCFullYear()}:${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0000`;
}

function isoTime(t: number): string {
  return new Date(BASE + t).toISOString();
}

const host = (source: string) => source.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pid = (s: string) => 1000 + (s.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 8000);

export const LOG_FILES = [
  "/var/log/syslog",
  "/var/log/auth.log",
  "/var/log/firewall.log",
  "/var/log/dns/query.log",
  "/var/log/nginx/access.log",
  "/var/log/tcp.log",
  "/var/log/mcp/gateway.log",
] as const;

export type LogFiles = Record<string, string[]>;

export function formatEvent(e: TelemetryEvent): Array<[string, string]> {
  const f = e.fields;
  const ts = syslogTime(e.t);
  const out: Array<[string, string]> = [["/var/log/syslog", `${ts} ${host(e.source)} ${e.category}: ${e.message}`]];

  switch (e.category) {
    case "auth":
      if (f.event === "login") {
        out.push(["/var/log/auth.log", `${ts} web sshd[${pid(String(f.src))}]: ${f.result === "success" ? "Accepted" : "Failed"} password for ${f.user} from ${f.src} port ${f.src_port} ssh2`]);
      }
      break;
    case "firewall": {
      const tag = f.event === "deny" ? "FW DENY" : f.event === "allow" ? "FW ALLOW" : f.event === "flow_end" ? "FW FLOW" : "FW POLICY";
      if (f.event === "flow_end") {
        out.push(["/var/log/firewall.log", `${ts} fw kernel: [${tag}] DIR=${f.direction} SRC=${f.src} DST=${f.dst} PROTO=${String(f.proto).toUpperCase()} DPT=${f.dst_port} BYTES_OUT=${f.bytes_out} BYTES_IN=${f.bytes_in} DURATION=${f.duration_ms}ms`]);
      } else if (f.event === "allow" || f.event === "deny") {
        out.push(["/var/log/firewall.log", `${ts} fw kernel: [${tag}] DIR=${f.direction} SRC=${f.src} DST=${f.dst} PROTO=${String(f.proto).toUpperCase()} SPT=${f.src_port} DPT=${f.dst_port}`]);
      } else {
        out.push(["/var/log/firewall.log", `${ts} fw kernel: [${tag}] ${e.message}`]);
      }
      break;
    }
    case "dns":
      if (f.event === "query") {
        out.push(["/var/log/dns/query.log", `${ts} dns named[53]: client ${f.client}: query ${f.qname} IN A -> ${f.answer || f.rcode}${f.upstream ? ` (forwarded to ${f.upstream})` : ""}`]);
      }
      break;
    case "http":
      if (f.event === "request") {
        out.push(["/var/log/nginx/access.log", `${f.src} - - [${apacheTime(e.t)}] "${f.method} ${f.path} HTTP/1.1" ${f.status} ${f.bytes_out} "-" "${f.user_agent}"`]);
      }
      break;
    case "tcp":
      out.push(["/var/log/tcp.log", `${ts} ${host(e.source)} tcp: ${e.message}`]);
      break;
    case "mcp":
      out.push(["/var/log/mcp/gateway.log", JSON.stringify({ ts: isoTime(e.t), ...f })]);
      break;
  }
  return out;
}

export function buildLogFiles(logs: TelemetryEvent[]): LogFiles {
  const files: LogFiles = Object.fromEntries(LOG_FILES.map((p) => [p, [] as string[]]));
  for (const e of logs) for (const [path, line] of formatEvent(e)) files[path].push(line);
  return files;
}
