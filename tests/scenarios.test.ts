import { describe, expect, it } from "vitest";
import { MISSIONS, SCENARIOS, Session } from "../src/engine/session";
import type { AttackType } from "../src/engine/scenarios";

// Reference detections. These live in the tests, not in the app: players write their own.
const REFERENCE_RULES = `
- title: Port scan
  source: firewall
  match: { event: deny, direction: in }
  distinct: dst_port
  count: ">= 10"
  window: 30s
  group_by: src
  severity: high
- title: SSH brute force
  source: auth
  match: { result: failure }
  count: ">= 8"
  window: 60s
  group_by: src
  severity: high
- title: DNS tunneling
  source: dns
  match: { qlen: "> 60" }
  count: ">= 10"
  window: 30s
  group_by: client
  severity: high
- title: Large upload to the internet
  source: firewall
  match: { event: flow_end, direction: out, bytes_out: "> 1000000" }
  group_by: src
  severity: high
- title: Poisoned MCP tool description
  source: mcp
  match: { event: tools_list, description: "contains <IMPORTANT>" }
  severity: critical
`;

describe("Defend scenarios", () => {
  for (const s of SCENARIOS) {
    it(`${s.id}: reference rules detect it, block contains it, correct report scores high`, () => {
      const session = new Session({ kind: "scenario", id: s.id }, 11);
      expect(session.setRules(REFERENCE_RULES).ok).toBe(true);
      const sim = session.world.sim;
      sim.runUntil(s.attackStart + 45_000);
      session.block("185.220.101.66");
      sim.runUntil(s.durationMs);
      const grade = session.submitReport({ type: s.truth.type as AttackType, attackerIp: s.truth.attackerIp, hostId: s.truth.hostId, notes: "" })!;
      const fps = session.alerts.filter((a) => !a.relevant);
      expect(fps.map((a) => a.summary)).toEqual([]);
      expect(session.alerts.some((a) => a.relevant)).toBe(true);
      expect(grade.score).toBeGreaterThanOrEqual(85);
    });
  }

  it("no rules and no response scores an F", () => {
    const session = new Session({ kind: "scenario", id: "door-rattler" }, 3);
    session.world.sim.runUntil(120_000);
    const grade = session.submitReport({ type: "", attackerIp: "", hostId: "", notes: "" })!;
    expect(grade.letter).toBe("F");
  });

  it("a noisy rule is punished as false positives", () => {
    const session = new Session({ kind: "scenario", id: "heavy-suitcase" }, 3);
    session.setRules("- title: Any HTTP\n  source: http\n");
    session.world.sim.runUntil(60_000);
    expect(session.alerts.filter((a) => !a.relevant).length).toBeGreaterThan(3);
  });
});

describe("Learn missions", () => {
  it("first-contact completes on a TTL-expired ping", () => {
    const s = new Session({ kind: "mission", id: "first-contact" });
    s.world.sim.ping("laptop-a", "93.184.216.34", { count: 1, ttl: 3 });
    s.world.sim.runToCompletion();
    expect(s.missionComplete).toBe(true);
  });

  it("website-down fails until the legacy rule is removed", () => {
    const s = new Session({ kind: "mission", id: "website-down" });
    s.world.browse("laptop-a", "news.example");
    s.world.sim.runToCompletion();
    expect(s.missionComplete).toBe(false);
    s.world.sim.setFirewallRules(s.world.sim.firewallRules.filter((r) => r.id !== "legacy-80"));
    s.world.browse("laptop-a", "news.example");
    s.world.sim.runToCompletion();
    expect(s.missionComplete).toBe(true);
  });

  it("wrong-address completes after fixing the A record", () => {
    const s = new Session({ kind: "mission", id: "wrong-address" });
    s.world.browse("laptop-a", "intranet.corp");
    s.world.sim.runToCompletion();
    expect(s.missionComplete).toBe(false);
    s.world.dns.records.set("intranet.corp", "172.16.0.20");
    s.world.sim.after(31_000, () => s.world.browse("laptop-a", "intranet.corp"));
    s.world.sim.runToCompletion(120_000);
    expect(s.missionComplete).toBe(true);
  });

  it("flaky-link completes after fixing the lossy cable", () => {
    const s = new Session({ kind: "mission", id: "flaky-link" });
    s.world.sim.setLink("l-fw-isp", { lossRate: 0 });
    s.world.sim.ping("laptop-a", "93.184.216.34", { count: 10 });
    s.world.sim.runToCompletion();
    expect(s.missionComplete).toBe(true);
  });

  it("all missions have unique ids", () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
  });
});
