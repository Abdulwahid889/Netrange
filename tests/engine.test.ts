import { describe, expect, it } from "vitest";
import { EventQueue } from "../src/engine/eventQueue";
import { httpRequest, sshLogin } from "../src/engine/apps";
import { createWorld, CORP_DNS } from "../src/engine/world";
import type { TelemetryEvent } from "../src/engine/types";

function setup(seed = 1) {
  const world = createWorld(seed);
  const log: TelemetryEvent[] = [];
  world.sim.onTelemetry((e) => log.push(e));
  return { world, sim: world.sim, log };
}

describe("EventQueue", () => {
  it("pops events in time order, ties in insertion order", () => {
    const q = new EventQueue();
    const out: string[] = [];
    q.push(5, () => out.push("c"));
    q.push(1, () => out.push("a"));
    q.push(5, () => out.push("d"));
    q.push(3, () => out.push("b"));
    while (q.size) q.pop()!.handler();
    expect(out).toEqual(["a", "b", "c", "d"]);
  });
});

describe("ICMP", () => {
  it("RTT equals the sum of link latencies both ways", () => {
    const { sim, log } = setup();
    sim.ping("laptop-a", "93.184.216.34", { count: 1 });
    sim.runToCompletion();
    const reply = log.find((e) => e.fields.rtt_ms !== undefined)!;
    // 2 + 1 + 20 + 18 = 41 ms each way, plus microseconds of serialization.
    expect(reply.fields.rtt_ms as number).toBeGreaterThan(82);
    expect(reply.fields.rtt_ms as number).toBeLessThan(82.1);
    expect(reply.fields.ttl).toBe(61); // 3 forwarding hops on the way back
  });

  it("reports time exceeded when TTL runs out", () => {
    const { sim, log } = setup();
    sim.ping("laptop-a", "93.184.216.34", { count: 1, ttl: 3 });
    sim.runToCompletion();
    expect(log.some((e) => e.message === "From 203.0.113.1 icmp_seq=0 Time to live exceeded")).toBe(true);
  });

  it("is deterministic for the same seed", () => {
    const run = (seed: number) => {
      const { sim, log } = setup(seed);
      sim.setLink("l-fw-isp", { lossRate: 0.3 });
      sim.ping("laptop-a", "93.184.216.34", { count: 20 });
      sim.runToCompletion();
      return log.map((e) => `${e.t.toFixed(3)} ${e.message}`);
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });

  it("has no route when a link is down", () => {
    const { sim, log } = setup();
    sim.setLink("l-isp-news", { up: false });
    sim.ping("laptop-a", "93.184.216.34", { count: 1 });
    sim.runToCompletion();
    expect(log.some((e) => e.message.startsWith("No route to host"))).toBe(true);
  });
});

describe("TCP + HTTP", () => {
  it("fetches a page through DNS, the firewall and the internet", () => {
    const { world, log } = setup();
    world.browse("laptop-a", "http://news.example/");
    world.sim.runToCompletion();
    const r = log.find((e) => e.fields.event === "client_result")!;
    expect(r.fields.status).toBe(200);
    expect(log.some((e) => e.fields.event === "flow_end" && Number(e.fields.bytes_in) > 40_000)).toBe(true);
  });

  it("recovers from packet loss with retransmits", () => {
    const { world, log } = setup(5);
    world.sim.setLink("l-fw-isp", { lossRate: 0.25 });
    world.browse("laptop-a", "http://news.example/");
    world.sim.runToCompletion(120_000);
    expect(log.some((e) => e.fields.event === "retransmit")).toBe(true);
    expect(log.find((e) => e.fields.event === "client_result")!.fields.status).toBe(200);
  });

  it("times out when the firewall drops the SYN", () => {
    const { world, log } = setup();
    world.sim.setFirewallRules([{ id: "x", action: "deny", direction: "out", proto: "tcp", dstPort: 80 }, ...world.sim.firewallRules]);
    world.browse("laptop-a", "http://news.example/");
    world.sim.runToCompletion();
    expect(log.filter((e) => e.fields.event === "deny").length).toBe(3); // SYN + 2 retries
    expect(log.find((e) => e.fields.event === "client_result")!.fields.error).toBe("connection timed out");
  });

  it("refuses connections to closed ports with a RST", () => {
    const { sim, log } = setup();
    let failed = "";
    sim.tcp("laptop-a").connect("172.16.0.20", 3306, { onFail: (_c, r) => (failed = r) });
    sim.runToCompletion();
    expect(failed).toBe("refused");
    expect(log.some((e) => e.fields.event === "refused" && e.fields.dst_port === 3306)).toBe(true);
  });

  it("queues big transfers behind a slow link", () => {
    const { sim, log } = setup();
    httpRequest(sim, "laptop-a", { host: "185.220.101.66", port: 443, method: "POST", path: "/x", bodyBytes: 2_000_000, dnsServer: CORP_DNS, log: true });
    sim.runToCompletion();
    const r = log.find((e) => e.fields.event === "client_result")!;
    // 2 MB over 100 Mbps is at least 160 ms of serialization on top of the RTT.
    expect(Number(r.fields.duration_ms)).toBeGreaterThan(160 + 100);
  });
});

describe("services", () => {
  it("logs SSH successes and failures", () => {
    const { sim, log } = setup();
    sshLogin(sim, "laptop-b", "172.16.0.20", "admin", "wrong");
    sshLogin(sim, "laptop-b", "172.16.0.20", "admin", "Corp!2026");
    sim.runToCompletion();
    const results = log.filter((e) => e.category === "auth").map((e) => e.fields.result).sort();
    expect(results).toEqual(["failure", "success"]);
  });

  it("forwards a DNS zone to its upstream", () => {
    const { sim, log } = setup();
    httpRequest(sim, "laptop-b", { host: "x.t.cdn-sync.net", dnsServer: CORP_DNS });
    sim.runToCompletion();
    expect(log.some((e) => e.category === "dns" && e.fields.upstream === "185.220.101.66")).toBe(true);
  });

  it("blocking an IP kills its established flows immediately", () => {
    const { world, sim, log } = setup();
    httpRequest(sim, "laptop-a", { host: "185.220.101.66", port: 443, method: "POST", path: "/x", bodyBytes: 3_000_000, dnsServer: CORP_DNS, log: true });
    sim.runUntil(150);
    world.blockIp("185.220.101.66");
    sim.runToCompletion(600_000);
    const r = log.find((e) => e.fields.event === "client_result")!;
    expect(r.fields.status).toBe(0);
    expect(r.fields.error).toBe("connection timed out");
  });
});
