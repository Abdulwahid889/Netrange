import { describe, expect, it } from "vitest";
import { compileRules, RuleEngine } from "../src/engine/rules";
import type { TelemetryEvent } from "../src/engine/types";

let id = 1;
const ev = (t: number, category: TelemetryEvent["category"], fields: TelemetryEvent["fields"]): TelemetryEvent =>
  ({ id: id++, t, source: "x", category, level: "info", message: `${category} event`, fields });

describe("rule language", () => {
  it("reports YAML and schema errors clearly", () => {
    expect(compileRules("- title: [oops").errors[0].message).toMatch(/YAML error/);
    expect(compileRules("- source: dns").errors[0].message).toMatch(/title/);
    expect(compileRules("- title: x\n  source: dns\n  window: forever").errors[0].message).toMatch(/bad window/);
    expect(compileRules("- title: x\n  match:\n    _attack: true").errors[0].message).toMatch(/not available/);
  });

  it("supports comparison, contains, regex and in", () => {
    const { rules } = compileRules(`
- title: big
  match: { bytes: "> 100", host: "contains EVIL", path: "matches /^\\\\/adm/", user: "in [root, admin]" }
`);
    const eng = new RuleEngine();
    eng.setRules(rules);
    expect(eng.process(ev(1, "http", { bytes: 101, host: "x.evil.net", path: "/admin", user: "admin" }))).toHaveLength(1);
    expect(eng.process(ev(10_000, "http", { bytes: 99, host: "x.evil.net", path: "/admin", user: "admin" }))).toHaveLength(0);
  });

  it("thresholds over a sliding window, per group, with cooldown", () => {
    const { rules } = compileRules(`
- title: brute
  source: auth
  match: { result: failure }
  count: ">= 3"
  window: 10s
  group_by: src
`);
    const eng = new RuleEngine();
    eng.setRules(rules);
    const fire = (t: number, src: string) => eng.process(ev(t, "auth", { result: "failure", src })).length;
    expect(fire(0, "a")).toBe(0);
    expect(fire(1000, "b")).toBe(0);
    expect(fire(2000, "a")).toBe(0);
    expect(fire(3000, "a")).toBe(1); // third failure from a within 10s
    expect(fire(4000, "a")).toBe(0); // cooldown
    expect(fire(30_000, "a")).toBe(0); // window expired, count restarts
  });

  it("counts distinct values", () => {
    const { rules } = compileRules(`
- title: scan
  source: firewall
  distinct: dst_port
  count: ">= 3"
  window: 5s
  group_by: src
`);
    const eng = new RuleEngine();
    eng.setRules(rules);
    const fire = (t: number, port: number) => eng.process(ev(t, "firewall", { src: "1.2.3.4", dst_port: port })).length;
    expect(fire(0, 22) + fire(1, 22) + fire(2, 22)).toBe(0);
    expect(fire(3, 80)).toBe(0);
    expect(fire(4, 443)).toBe(1);
  });
});
