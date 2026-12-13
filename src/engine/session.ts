import { CHALLENGES, challengeInfo, type Challenge, type ChallengeInfo, type Verdict } from "./challenges";
import { LESSON_LABS, type LabSignal, type LessonLab } from "./lessons";
import { MISSIONS, missionInfo, type Mission, type MissionInfo } from "./missions";
import { compileRules, RuleEngine, type Alert, type RuleError } from "./rules";
import { gradeScenario, SCENARIOS, scenarioInfo, type Grade, type Report, type ResponseAction, type Scenario, type ScenarioInfo } from "./scenarios";
import { compileScript, formatValue, makeNetApi, ScriptStopped, type ScriptSignal } from "./scripting";
import { sanitize } from "./telemetry";
import type { TelemetryEvent } from "./types";
import { createWorld, type World } from "./world";

// A Session is one playthrough: a world plus whatever mode it's in.
// The Web Worker drives a Session; tests drive it directly.

export type Mode =
  | { kind: "sandbox" }
  | { kind: "mission"; id: string }
  | { kind: "scenario"; id: string }
  | { kind: "code"; id: string }
  | { kind: "lesson"; id: string };

export interface ScriptLine {
  t: number;
  text: string;
  level: "out" | "error" | "result" | "system";
}

export interface ScriptStatus {
  state: "idle" | "running" | "done" | "error" | "stopped";
  verdict?: Verdict;
}

export type PublicAlert = Omit<Alert, "events"> & { events: TelemetryEvent[] };

export { sanitize };

export class Session {
  readonly world: World;
  readonly mission?: Mission;
  readonly scenario?: Scenario;
  readonly challenge?: Challenge;
  /** Tag applied to traffic from player scripts (unused for grading today). */
  scriptTag?: string;
  challengeState: Record<string, unknown> = {};
  scriptStatus: ScriptStatus = { state: "idle" };
  readonly lesson?: LessonLab;
  /** Which lab steps are done. */
  lessonDone: boolean[] = [];
  private lessonChanged = false;
  missionComplete = false;
  grade?: Grade;
  readonly alerts: Array<Alert & { relevant: boolean }> = [];
  readonly actions: ResponseAction[] = [];

  private engine = new RuleEngine();
  private telemetryBuffer: TelemetryEvent[] = [];
  private alertBuffer: PublicAlert[] = [];
  private completionBuffer = false;
  private scriptLines: ScriptLine[] = [];
  private statusChanged = false;
  private signal: ScriptSignal | null = null;

  constructor(
    readonly mode: Mode,
    seed = 42,
  ) {
    this.world = createWorld(seed);
    const { sim } = this.world;

    sim.onTelemetry((e) => {
      this.telemetryBuffer.push(sanitize(e));
      if (this.mission && !this.missionComplete && this.mission.check(e, this.world)) {
        this.missionComplete = true;
        this.completionBuffer = true;
      }
      if (this.lesson) this.lessonSignal({ type: "telemetry", e });
      if (this.scenario && !this.grade) {
        for (const a of this.engine.process(e)) {
          const relevant = a.events.some((ev) => ev.fields._attack === true);
          this.alerts.push({ ...a, relevant });
          this.alertBuffer.push({ ...a, events: a.events.map(sanitize) });
        }
      }
    });

    if (mode.kind === "mission") {
      this.mission = MISSIONS.find((m) => m.id === mode.id);
      if (!this.mission) throw new Error(`Unknown mission ${mode.id}`);
      this.mission.setup(this.world);
    } else if (mode.kind === "lesson") {
      this.lesson = LESSON_LABS[mode.id];
      if (!this.lesson) throw new Error(`Unknown lesson ${mode.id}`);
      this.lessonDone = this.lesson.steps.map(() => false);
      this.lesson.setup?.(this.world);
      if (this.lesson.background) this.world.startBackground();
    } else if (mode.kind === "code") {
      this.challenge = CHALLENGES.find((c) => c.id === mode.id);
      if (!this.challenge) throw new Error(`Unknown challenge ${mode.id}`);
      if (this.challenge.background) this.world.startBackground();
    } else if (mode.kind === "scenario") {
      this.scenario = SCENARIOS.find((s) => s.id === mode.id);
      if (!this.scenario) throw new Error(`Unknown scenario ${mode.id}`);
      this.world.startBackground();
      this.scenario.run(this.world, this.scenario.attackStart);
    }
  }

  get info(): { mission?: MissionInfo; scenario?: ScenarioInfo; challenge?: ChallengeInfo } {
    return {
      mission: this.mission ? missionInfo(this.mission) : undefined,
      scenario: this.scenario ? scenarioInfo(this.scenario) : undefined,
      challenge: this.challenge ? challengeInfo(this.challenge) : undefined,
    };
  }

  /** Terminal practice: start a scenario's attack inside a free-play network. */
  launchAttack(id: string, delayMs = 8000): void {
    const s = SCENARIOS.find((x) => x.id === id);
    if (!s) throw new Error(`Unknown scenario ${id}`);
    this.world.startBackground();
    s.run(this.world, this.world.sim.now + delayMs);
  }

  // -------------------------------------------------------------- lessons

  /** Feed a telemetry event or a player action to the current lab step. */
  lessonSignal(signal: LabSignal): void {
    const lab = this.lesson;
    if (!lab) return;
    for (let i = 0; i < lab.steps.length; i++) {
      if (this.lessonDone[i]) continue;
      if (lab.steps[i](signal, this.world)) {
        this.lessonDone[i] = true;
        this.lessonChanged = true;
      }
      if (!lab.anyOrder) return; // ordered labs only look at the first unfinished step
    }
  }

  get lessonComplete(): boolean {
    return this.lessonDone.length > 0 && this.lessonDone.every(Boolean);
  }

  /** Lesson tool: try to open a TCP connection and report open / closed / filtered. */
  portTest(fromId: string, ip: string, port: number): void {
    const { sim } = this.world;
    const node = sim.node(fromId);
    let settled = false;
    const report = (result: "open" | "closed" | "filtered", why: string) => {
      if (settled) return;
      settled = true;
      sim.emit(node.label, "tcp", result === "open" ? "info" : "warn", `Port ${port} on ${ip}: ${result.toUpperCase()} (${why})`, {
        event: "port_test",
        src: node.ip,
        dst: ip,
        dst_port: port,
        result,
      });
    };
    const conn = sim.tcp(fromId).connect(ip, port, {
      onOpen: (c) => {
        c.close();
        report("open", "got a SYN-ACK, something is listening");
      },
      onFail: (_c, reason) =>
        reason === "refused" ? report("closed", "got a RST, nothing is listening") : report("filtered", "no answer at all"),
    });
    sim.after(2500, () => {
      if (settled) return;
      conn.abort();
      report("filtered", "no answer before the timeout, something dropped the SYN");
    });
  }

  // ------------------------------------------------------------ Code Lab

  scriptPrint(text: string, level: ScriptLine["level"] = "out"): void {
    this.scriptLines.push({ t: this.world.sim.now, text, level });
    if (this.scriptLines.length > 2000) this.scriptLines.splice(0, this.scriptLines.length - 2000);
  }

  private setStatus(s: ScriptStatus): void {
    this.scriptStatus = s;
    this.statusChanged = true;
  }

  /** Run player code inside the simulation. Resolves when the script finishes. */
  runScript(code: string, fromId?: string): Promise<void> {
    this.stopScript();
    const from = this.challenge && !this.challenge.fromSelectable ? this.challenge.from : fromId ?? "laptop-a";
    let fn: ReturnType<typeof compileScript>;
    try {
      fn = compileScript(code);
    } catch (e) {
      this.scriptPrint(`SyntaxError: ${(e as Error).message}`, "error");
      this.setStatus({ state: "error" });
      return Promise.resolve();
    }
    const signal: ScriptSignal = { aborted: false };
    this.signal = signal;
    const cleanups: Array<() => void> = [];
    const node = this.world.sim.node(from);
    this.scriptPrint(`▶ Running on ${node.label} (${node.ip}) at T+${(this.world.sim.now / 1000).toFixed(3)}s`, "system");
    this.setStatus({ state: "running" });
    this.challenge?.onRun?.(this);
    const print = (...args: unknown[]) => {
      if (!signal.aborted) this.scriptPrint(args.map(formatValue).join(" "));
    };
    const api = makeNetApi(this, from, signal, cleanups);
    return fn(api, print)
      .then((result) => {
        if (signal.aborted) return;
        if (result !== undefined) this.scriptPrint(`← returned ${formatValue(result)}`, "result");
        const verdict = this.challenge?.check?.(result, this);
        this.scriptPrint(`■ Finished at T+${(this.world.sim.now / 1000).toFixed(3)}s`, "system");
        this.setStatus({ state: "done", verdict });
      })
      .catch((e: unknown) => {
        if (e instanceof ScriptStopped || signal.aborted) return;
        const err = e as Error;
        this.scriptPrint(`${err?.name ?? "Error"}: ${err?.message ?? String(e)}`, "error");
        this.setStatus({ state: "error" });
      })
      .finally(() => {
        for (const c of cleanups) c();
        if (this.signal === signal) this.signal = null;
      });
  }

  stopScript(): void {
    if (!this.signal) return;
    this.signal.aborted = true;
    this.signal = null;
    this.scriptPrint("■ Stopped", "system");
    this.setStatus({ state: "stopped" });
  }

  setRules(yaml: string): { ok: boolean; errors: RuleError[]; count: number } {
    const { rules, errors } = compileRules(yaml);
    if (errors.length === 0) this.engine.setRules(rules);
    return { ok: errors.length === 0, errors, count: rules.length };
  }

  block(ip: string): void {
    this.actions.push({ t: this.world.sim.now, type: "block", target: ip });
    this.world.blockIp(ip);
    this.world.sim.emit("SOC", "response", "warn", `Analyst blocked ${ip} at the firewall`, { event: "block", target: ip });
  }

  isolate(nodeId: string): void {
    const label = this.world.sim.node(nodeId).label;
    this.actions.push({ t: this.world.sim.now, type: "isolate", target: nodeId });
    this.world.sim.isolate(nodeId);
    this.world.sim.emit("SOC", "response", "warn", `Analyst isolated ${label} from the network`, { event: "isolate", target: label });
  }

  submitReport(report: Report): Grade | undefined {
    if (!this.scenario || this.grade) return this.grade;
    this.grade = gradeScenario(this.scenario, this.alerts, this.actions, report, (id) => this.world.sim.node(id).label);
    return this.grade;
  }

  drain(): {
    telemetry: TelemetryEvent[];
    alerts: PublicAlert[];
    missionComplete: boolean;
    scriptLines: ScriptLine[];
    scriptStatus?: ScriptStatus;
    lessonDone?: boolean[];
  } {
    const out = {
      lessonDone: this.lessonChanged ? [...this.lessonDone] : undefined,
      telemetry: this.telemetryBuffer,
      alerts: this.alertBuffer,
      missionComplete: this.completionBuffer,
      scriptLines: this.scriptLines,
      scriptStatus: this.statusChanged ? this.scriptStatus : undefined,
    };
    this.telemetryBuffer = [];
    this.alertBuffer = [];
    this.completionBuffer = false;
    this.scriptLines = [];
    this.statusChanged = false;
    this.lessonChanged = false;
    return out;
  }
}

export { CHALLENGES, MISSIONS, SCENARIOS };
