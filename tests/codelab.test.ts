import { describe, expect, it } from "vitest";
import { Session } from "../src/engine/session";

/** Advance simulated time in small steps so awaited promises can continue in between. */
async function runScript(session: Session, code: string, maxMs = 200_000, from?: string) {
  let finished = false;
  const p = session.runScript(code, from).then(() => (finished = true));
  const sim = session.world.sim;
  const end = sim.now + maxMs;
  while (!finished && sim.now < end) {
    sim.runUntil(sim.now + 5);
    await Promise.resolve();
    await new Promise((r) => setImmediate(r));
  }
  await p;
  return session.drain();
}

const SOLUTIONS: Record<string, string> = {
  "hello-packet": `const r = await net.ping("93.184.216.34", { count: 5 }); return r.avgMs;`,
  "port-scanner": `
    const open = [];
    for (let start = 1; start <= 1024; start += 128) {
      const ports = Array.from({ length: 128 }, (_, i) => start + i).filter((p) => p <= 1024);
      const states = await Promise.all(ports.map((p) => net.scan("172.16.0.20", p)));
      ports.forEach((p, i) => states[i] === "open" && open.push(p));
    }
    return open;`,
  "outside-in": `
    const result = { open: [], closed: [], filtered: [] };
    for (const p of [21, 22, 23, 25, 80, 443, 3306, 8080]) result[await net.scan("172.16.0.20", p)].push(p);
    return result;`,
  "auto-responder": `
    const failures = {}; const blocked = new Set();
    net.on("auth", (e) => {
      if (e.fields.result !== "failure") return;
      const ip = e.fields.src;
      failures[ip] = (failures[ip] || []).filter((t) => t > e.t - 30000).concat(e.t);
      if (failures[ip].length >= 5 && !blocked.has(ip)) { blocked.add(ip); net.block(ip); print("blocked", ip); }
    });
    await net.sleep(120000);`,
};

describe("Code Lab", () => {
  for (const [id, code] of Object.entries(SOLUTIONS)) {
    it(`${id}: reference solution passes`, async () => {
      const s = new Session({ kind: "code", id }, 9);
      const out = await runScript(s, code);
      expect(s.scriptStatus.state).toBe("done");
      expect(s.scriptStatus.verdict, JSON.stringify(out.scriptLines.slice(-5))).toMatchObject({ pass: true });
    }, 60_000);
  }

  it("starter code does not pass", async () => {
    const s = new Session({ kind: "code", id: "hello-packet" }, 9);
    await runScript(s, `return 0;`);
    expect(s.scriptStatus.verdict?.pass).toBe(false);
  });

  it("blocking the admin fails the auto-responder", async () => {
    const s = new Session({ kind: "code", id: "auto-responder" }, 9);
    await runScript(s, `net.block("10.0.1.11"); await net.sleep(1000);`);
    expect(s.scriptStatus.verdict?.pass).toBe(false);
  });

  it("reports runtime and syntax errors", async () => {
    const s = new Session({ kind: "code", id: "scratchpad" }, 9);
    let out = await runScript(s, `undefinedThing.call();`);
    expect(out.scriptLines.some((l) => l.level === "error" && l.text.includes("ReferenceError"))).toBe(true);
    out = await runScript(s, `this is not javascript`);
    expect(out.scriptLines.some((l) => l.text.startsWith("SyntaxError"))).toBe(true);
  });

  it("stop aborts a running script", async () => {
    const s = new Session({ kind: "code", id: "scratchpad" }, 9);
    const p = s.runScript(`while (true) { await net.sleep(100); print("tick"); }`);
    s.world.sim.runUntil(1000);
    await new Promise((r) => setImmediate(r));
    s.stopScript();
    s.world.sim.runUntil(5000);
    await p;
    expect(s.scriptStatus.state).toBe("stopped");
  });
});
