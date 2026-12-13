import { describe, expect, it } from "vitest";
import { Session } from "../src/engine/session";
import { buildLogFiles } from "../src/terminal/logfiles";
import { Shell, tokenize } from "../src/terminal/shell";
import type { TelemetryEvent } from "../src/engine/types";

function liveShell(scenario = "door-rattler", untilMs = 60_000) {
  const s = new Session({ kind: "scenario", id: scenario }, 5);
  const logs: TelemetryEvent[] = [];
  s.world.sim.onTelemetry((e) => logs.push(e));
  s.world.sim.runUntil(untilMs);
  const blocked: string[] = [];
  const shell = new Shell({
    files: () => buildLogFiles(logs),
    block: (ip) => blocked.push(ip),
    nodes: [...s.world.sim.nodes.values()],
  });
  return { shell, blocked };
}

describe("terminal", () => {
  it("tokenizes quotes", () => {
    expect(tokenize(`grep "Failed password" 'a b' c`)).toEqual(["grep", "Failed password", "a b", "c"]);
    expect(tokenize(`awk '{print $11}'`)).toEqual(["awk", "{print $11}"]);
  });

  it("the classic brute-force pipeline finds the attacker at the top", () => {
    const { shell } = liveShell();
    const r = shell.run(`grep Failed /var/log/auth.log | awk '{print $11}' | sort | uniq -c | sort -rn | head -1`);
    expect(r.error).toBeFalsy();
    expect(r.stages).toBe(6);
    expect(r.out[0]).toMatch(/^\s+\d+ 185\.220\.101\.66$/);
    expect(Number(r.out[0].trim().split(" ")[0])).toBeGreaterThan(10);
  });

  it("auth.log lines look like real sshd lines", () => {
    const { shell } = liveShell();
    const line = shell.run("head -1 /var/log/auth.log").out[0];
    expect(line).toMatch(/^Dec 13 \d\d:\d\d:\d\d web sshd\[\d+\]: (Failed|Accepted) password for \S+ from [\d.]+ port \d+ ssh2$/);
  });

  it("grep flags: -c, -v, -i, -o", () => {
    const { shell } = liveShell();
    const total = Number(shell.run("wc -l /var/log/auth.log").out[0]);
    const failed = Number(shell.run("grep -c Failed /var/log/auth.log").out[0]);
    const notFailed = Number(shell.run("grep -v Failed /var/log/auth.log | wc -l").out[0]);
    expect(failed + notFailed).toBe(total);
    expect(Number(shell.run("grep -ic FAILED /var/log/auth.log").out[0])).toBe(failed);
    expect(shell.run("grep -o '185\\.220\\.[0-9.]*' /var/log/auth.log | sort -u").out).toEqual(["185.220.101.66"]);
  });

  it("cut, tail, ls and errors", () => {
    const { shell } = liveShell();
    expect(shell.run("cut -d ' ' -f 4 /var/log/auth.log | sort -u").out).toEqual(["web"]);
    expect(shell.run("tail -n 3 /var/log/syslog").out.length).toBe(3);
    expect(shell.run("ls").out.some((l) => l.endsWith("/var/log/auth.log"))).toBe(true);
    expect(shell.run("cat /etc/shadow")).toMatchObject({ error: true, out: ["cat: /etc/shadow: No such file or directory"] });
    expect(shell.run("rm -rf /").out[0]).toMatch(/command not found/);
    expect(shell.run("grep x |").error).toBe(true);
  });

  it("block and intel", () => {
    const { shell, blocked } = liveShell();
    expect(shell.run("intel 185.220.101.66").out.join("\n")).toMatch(/MALICIOUS/);
    expect(shell.run("intel 10.0.1.10").out.join("\n")).toMatch(/Laptop A/);
    shell.run("block 185.220.101.66");
    expect(blocked).toEqual(["185.220.101.66"]);
  });

  it("finds exfiltration in firewall flow logs", () => {
    const { shell } = liveShell("heavy-suitcase", 70_000);
    const r = shell.run("grep 'FW FLOW' /var/log/firewall.log | grep -o 'BYTES_OUT=[0-9]*' | sort -t= -k2 -n | tail -1");
    expect(Number(r.out[0].split("=")[1])).toBeGreaterThan(2_000_000);
    const big = shell.run("grep 'FW FLOW' /var/log/firewall.log | grep 'DST=185.220.101.66'").out;
    expect(big.length).toBeGreaterThan(0);
  });

  it("tab completes commands and files", () => {
    const { shell } = liveShell();
    expect(shell.complete("gr")).toBe("grep ");
    expect(shell.complete("cat /var/log/au")).toBe("cat /var/log/auth.log");
    expect(shell.complete("cat x | so")).toBe("cat x | sort ");
  });
});
