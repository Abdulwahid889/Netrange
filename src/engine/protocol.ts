import type { ChallengeInfo } from "./challenges";
import type { MissionInfo } from "./missions";
import type { RuleError } from "./rules";
import type { Grade, Report, ScenarioInfo } from "./scenarios";
import type { Mode, PublicAlert, ScriptLine, ScriptStatus } from "./session";
import type { FirewallRule, InFlight, Layer, Link, NetNode, PingOptions, Snapshot, TelemetryEvent } from "./types";

// Messages between the UI thread and the simulation worker.

export type ToWorker =
  | { type: "load"; mode: Mode; seed?: number; speed?: number }
  | { type: "ping"; from: string; dstIp: string; opts?: PingOptions }
  | { type: "browse"; from: string; url: string }
  | { type: "setLink"; id: string; patch: Partial<Pick<Link, "latencyMs" | "bandwidthMbps" | "lossRate" | "up">> }
  | { type: "setFirewall"; rules: FirewallRule[] }
  | { type: "setDns"; records: Record<string, string> }
  | { type: "background"; on: boolean }
  | { type: "setRules"; yaml: string }
  | { type: "block"; ip: string }
  | { type: "isolate"; nodeId: string }
  | { type: "report"; report: Report }
  | { type: "inspect"; packetId: number }
  | { type: "runScript"; code: string; from?: string }
  | { type: "stopScript" }
  | { type: "portTest"; from: string; ip: string; port: number }
  | { type: "launchAttack"; id: string }
  | { type: "play" }
  | { type: "pause" }
  | { type: "speed"; value: number };

export interface WorldConfig {
  firewall: FirewallRule[];
  dns: Record<string, string>;
  background: boolean;
}

export type FromWorker =
  | {
      type: "init";
      nodes: NetNode[];
      snapshot: Snapshot;
      config: WorldConfig;
      mission?: MissionInfo;
      scenario?: ScenarioInfo;
      challenge?: ChallengeInfo;
      speed: number;
    }
  | {
      type: "tick";
      snapshot: Snapshot;
      telemetry: TelemetryEvent[];
      alerts: PublicAlert[];
      playing: boolean;
      speed: number;
      missionComplete: boolean;
      scriptLines: ScriptLine[];
      scriptStatus?: ScriptStatus;
      lessonDone?: boolean[];
    }
  | { type: "config"; config: WorldConfig }
  | { type: "rules"; ok: boolean; errors: RuleError[]; count: number }
  | { type: "graded"; grade: Grade }
  | { type: "inspect"; packetId: number; result: { flight: InFlight; layers: Layer[] } | null };
