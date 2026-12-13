import { expect, it } from "vitest";
import { QUICK_COMMANDS } from "../src/components/terminal/Terminal";
import { Session } from "../src/engine/session";
import { buildLogFiles } from "../src/terminal/logfiles";
import { Shell } from "../src/terminal/shell";
import type { TelemetryEvent } from "../src/engine/types";

it("every quick command runs without error against live logs", () => {
  const logs: TelemetryEvent[] = [];
  const s = new Session({ kind: "sandbox" }, 2);
  s.world.sim.onTelemetry((e) => logs.push(e));
  for (const id of ["door-rattler", "knock-knock", "chatty-resolver", "heavy-suitcase", "poisoned-well"]) s.launchAttack(id, 2000);
  s.world.sim.runUntil(90_000);
  const shell = new Shell({ files: () => buildLogFiles(logs), nodes: [...s.world.sim.nodes.values()] });
  for (const q of QUICK_COMMANDS) {
    const r = shell.run(q.cmd);
    expect(r.error, `${q.label}: ${r.out[0]}`).toBeFalsy();
    expect(r.out.length, q.label).toBeGreaterThan(0);
  }
  expect(shell.run(QUICK_COMMANDS[2].cmd).out.at(-1)).toMatch(/DST=185\.220\.101\.66/);
  expect(shell.run(QUICK_COMMANDS[3].cmd).out.at(-1)).toMatch(/cdn-sync\.net/);
});
