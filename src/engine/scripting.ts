import { CORP_DNS } from "./world";
import { httpRequest, resolve, sshLogin } from "./apps";
import type { Session } from "./session";
import { sanitize } from "./telemetry";
import type { PingResult } from "./simulation";
import type { FirewallRule, TelemetryEvent } from "./types";

// Code Lab: the `net` API that player scripts use.
// Scripts run inside the simulation worker. Every call is asynchronous in
// *simulated* time: `await net.sleep(1000)` waits one simulated second.

export interface ScriptSignal {
  aborted: boolean;
}

export type PortState = "open" | "closed" | "filtered";

export class ScriptStopped extends Error {
  constructor() {
    super("Script stopped");
  }
}

export function makeNetApi(session: Session, fromId: string, signal: ScriptSignal, cleanups: Array<() => void>) {
  const { world } = session;
  const { sim } = world;
  const host = sim.node(fromId);
  const check = () => {
    if (signal.aborted) throw new ScriptStopped();
  };
  const wait = <T>(fn: (done: (v: T) => void) => void) =>
    new Promise<T>((res, rej) => {
      check();
      fn((v) => (signal.aborted ? rej(new ScriptStopped()) : res(v)));
    });

  const api = {
    /** The machine this script runs on. */
    host: { id: host.id, label: host.label, ip: host.ip },
    /** Every machine on the map. */
    nodes: [...sim.nodes.values()].map((n) => ({ id: n.id, label: n.label, ip: n.ip, kind: n.kind, zone: n.zone })),
    /** Current simulated time in milliseconds. */
    get now() {
      return sim.now;
    },

    sleep(ms: number): Promise<void> {
      return wait<void>((done) => sim.after(Math.max(0, ms), () => done()));
    },

    ping(ip: string, opts: { count?: number; ttl?: number; intervalMs?: number } = {}): Promise<PingResult> {
      return wait<PingResult>((done) => {
        sim.ping(fromId, ip, { count: opts.count ?? 1, ttl: opts.ttl ?? 64, intervalMs: opts.intervalMs ?? 200 }, done);
      });
    },

    /** TCP connect scan of one port: open (SYN-ACK), closed (RST) or filtered (no answer). */
    scan(ip: string, port: number, opts: { timeoutMs?: number } = {}): Promise<PortState> {
      return wait<PortState>((done) => {
        let settled = false;
        const finish = (s: PortState) => {
          if (settled) return;
          settled = true;
          done(s);
        };
        const conn = sim.tcp(fromId).connect(ip, port, {
          onOpen: (c) => {
            c.abort();
            finish("open");
          },
          onFail: (_c, reason) => finish(reason === "refused" ? "closed" : "filtered"),
        }, session.scriptTag);
        sim.after(opts.timeoutMs ?? 1500, () => {
          if (settled) return;
          conn.abort();
          finish("filtered");
        });
      });
    },

    resolve(name: string): Promise<string | null> {
      return wait<string | null>((done) => resolve(sim, fromId, name, CORP_DNS, (ip) => done(ip), { tag: session.scriptTag, noCache: true }));
    },

    http(url: string, opts: { method?: string; bytes?: number } = {}): Promise<{ status: number; bytes: number; ms: number; error?: string }> {
      const m = /^(?:https?:\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/.exec(url.trim());
      if (!m) return Promise.reject(new Error(`Bad URL: ${url}`));
      const started = sim.now;
      return wait((done) =>
        httpRequest(sim, fromId, {
          host: m[1],
          port: m[2] ? Number(m[2]) : 80,
          path: m[3] ?? "/",
          method: opts.method ?? "GET",
          bodyBytes: opts.bytes ?? 0,
          userAgent: "netrange-script/1.0",
          dnsServer: CORP_DNS,
          tag: session.scriptTag,
          log: true,
        }, (res, err) => done({ status: res?.status ?? 0, bytes: res?.bodyBytes ?? 0, ms: Math.round(sim.now - started), ...(err ? { error: err } : {}) })),
      );
    },

    ssh(ip: string, user: string, password: string): Promise<boolean | null> {
      return wait((done) => sshLogin(sim, fromId, ip, user, password, done, session.scriptTag));
    },

    /** Subscribe to live telemetry. category: "firewall", "dns", "auth", ... or "*" for everything. */
    on(category: string, fn: (e: TelemetryEvent) => void): () => void {
      check();
      const off = sim.onTelemetry((e) => {
        if (signal.aborted) return;
        if (category !== "*" && e.category !== category) return;
        try {
          fn(sanitize(e));
        } catch (err) {
          session.scriptPrint(`Error in net.on("${category}") handler: ${(err as Error).message}`, "error");
        }
      });
      cleanups.push(off);
      return off;
    },

    /** Incident response: deny all traffic to and from an IP at the firewall. */
    block(ip: string): void {
      check();
      session.block(ip);
    },

    /** Incident response: cut a machine off the network (by node id). */
    isolate(nodeId: string): void {
      check();
      session.isolate(nodeId);
    },

    firewall: {
      get rules(): FirewallRule[] {
        return sim.firewallRules.map((r) => ({ ...r }));
      },
      set(rules: FirewallRule[]): void {
        check();
        sim.setFirewallRules(rules.map((r, i) => ({ ...r, id: r.id ?? `s${i}` })));
      },
    },
  };
  return api;
}

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
  ...args: string[]
) => (...a: unknown[]) => Promise<unknown>;

export function compileScript(code: string): (net: unknown, print: unknown) => Promise<unknown> {
  return new AsyncFunction("net", "print", `"use strict";\n${code}`) as (net: unknown, print: unknown) => Promise<unknown>;
}

export function formatValue(v: unknown): string {
  if (typeof v === "string") return v;
  if (v === undefined) return "undefined";
  try {
    return JSON.stringify(v, null, 0);
  } catch {
    return String(v);
  }
}

/** TypeScript declarations for the editor, so players get autocomplete. */
export const NET_DTS = `
type PortState = "open" | "closed" | "filtered";
interface PingResult { ip: string; sent: number; received: number; lossPct: number; avgMs: number | null; rtts: number[] }
interface HttpResult { status: number; bytes: number; ms: number; error?: string }
interface TelemetryEvent { id: number; t: number; source: string; category: string; level: "info" | "warn" | "error"; message: string; fields: Record<string, string | number | boolean> }
interface FirewallRule { id?: string; action: "allow" | "deny"; direction: "in" | "out" | "any"; proto: "any" | "tcp" | "udp" | "icmp"; src?: string; dst?: string; dstPort?: number; note?: string }
interface NetNode { id: string; label: string; ip: string; kind: string; zone: "lan" | "dmz" | "internet" }
declare const net: {
  /** The machine this script runs on. */
  readonly host: { id: string; label: string; ip: string };
  /** Every machine on the map. */
  readonly nodes: NetNode[];
  /** Current simulated time in ms. */
  readonly now: number;
  /** Wait in simulated milliseconds. */
  sleep(ms: number): Promise<void>;
  /** Send ICMP echo requests. */
  ping(ip: string, opts?: { count?: number; ttl?: number; intervalMs?: number }): Promise<PingResult>;
  /** TCP connect scan of one port. */
  scan(ip: string, port: number, opts?: { timeoutMs?: number }): Promise<PortState>;
  /** DNS A lookup through the company DNS server. */
  resolve(name: string): Promise<string | null>;
  /** HTTP request. bytes = request body size. */
  http(url: string, opts?: { method?: string; bytes?: number }): Promise<HttpResult>;
  /** Try an SSH password login. true = accepted, false = rejected, null = no connection. */
  ssh(ip: string, user: string, password: string): Promise<boolean | null>;
  /** Subscribe to live telemetry. Returns an unsubscribe function. */
  on(category: "firewall" | "dns" | "http" | "tcp" | "auth" | "mcp" | "icmp" | "link" | "routing" | "*", fn: (e: TelemetryEvent) => void): () => void;
  /** Deny all traffic to and from an IP at the firewall. */
  block(ip: string): void;
  /** Cut a machine off the network by node id, e.g. "laptop-a". */
  isolate(nodeId: string): void;
  firewall: { readonly rules: FirewallRule[]; set(rules: FirewallRule[]): void };
};
/** Print to the script output. */
declare function print(...values: unknown[]): void;
`;
