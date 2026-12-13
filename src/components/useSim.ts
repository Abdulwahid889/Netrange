"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChallengeInfo } from "../engine/challenges";
import type { MissionInfo } from "../engine/missions";
import type { FromWorker, ToWorker, WorldConfig } from "../engine/protocol";
import type { RuleError } from "../engine/rules";
import type { Grade, ScenarioInfo } from "../engine/scenarios";
import type { Mode, PublicAlert, ScriptLine, ScriptStatus } from "../engine/session";
import type { InFlight, Layer, NetNode, Snapshot, TelemetryEvent } from "../engine/types";

export interface SimState {
  nodes: NetNode[];
  snap: Snapshot | null;
  logs: TelemetryEvent[];
  alerts: PublicAlert[];
  config: WorldConfig | null;
  mission?: MissionInfo;
  scenario?: ScenarioInfo;
  challenge?: ChallengeInfo;
  scriptLines: ScriptLine[];
  scriptStatus: ScriptStatus;
  /** The worker stopped responding (e.g. an infinite loop in a script) and was shut down. */
  frozen: boolean;
  /** Course lessons: which lab steps are done. */
  lessonDone: boolean[];
  playing: boolean;
  speed: number;
  missionComplete: boolean;
  rules: { ok: boolean; errors: RuleError[]; count: number } | null;
  grade: Grade | null;
  inspected: { packetId: number; result: { flight: InFlight; layers: Layer[] } | null } | null;
}

/** Owns the simulation Web Worker for one page and mirrors its state into React. */
export function useSim(mode: Mode, opts: { speed?: number; maxLogs?: number; startPaused?: boolean; background?: boolean } = {}) {
  const maxLogs = opts.maxLogs ?? 500;
  const worker = useRef<Worker | null>(null);
  const [s, setS] = useState<SimState>({
    nodes: [],
    snap: null,
    logs: [],
    alerts: [],
    config: null,
    playing: true,
    speed: opts.speed ?? 0.02,
    missionComplete: false,
    rules: null,
    grade: null,
    inspected: null,
    scriptLines: [],
    scriptStatus: { state: "idle" },
    frozen: false,
    lessonDone: [],
  });
  const modeKey = JSON.stringify(mode);
  const [nonce, setNonce] = useState(0);
  const lastTick = useRef(0);

  useEffect(() => {
    const w = new Worker(new URL("../engine/sim.worker.ts", import.meta.url), { type: "module" });
    lastTick.current = performance.now();
    const watchdog = setInterval(() => {
      if (document.hidden) {
        // Background tabs get throttled; don't mistake that for a frozen script.
        lastTick.current = performance.now();
        return;
      }
      if (performance.now() - lastTick.current > 3000) {
        clearInterval(watchdog);
        w.terminate();
        setS((p) => ({ ...p, frozen: true, playing: false, scriptStatus: { state: "error" } }));
      }
    }, 1000);
    w.onmessage = (ev: MessageEvent<FromWorker>) => {
      const msg = ev.data;
      lastTick.current = performance.now();
      switch (msg.type) {
        case "init":
          setS((p) => ({
            ...p,
            nodes: msg.nodes,
            snap: msg.snapshot,
            config: msg.config,
            mission: msg.mission,
            scenario: msg.scenario,
            challenge: msg.challenge,
            scriptLines: [],
            scriptStatus: { state: "idle" },
            frozen: false,
            lessonDone: [],
            speed: msg.speed,
            logs: [],
            alerts: [],
            grade: null,
            missionComplete: false,
          }));
          break;
        case "tick":
          setS((p) => ({
            ...p,
            snap: msg.snapshot,
            playing: msg.playing,
            speed: msg.speed,
            logs: msg.telemetry.length ? [...p.logs, ...msg.telemetry].slice(-maxLogs) : p.logs,
            alerts: msg.alerts.length ? [...p.alerts, ...msg.alerts] : p.alerts,
            missionComplete: p.missionComplete || msg.missionComplete,
            scriptLines: msg.scriptLines.length ? [...p.scriptLines, ...msg.scriptLines].slice(-1000) : p.scriptLines,
            scriptStatus: msg.scriptStatus ?? p.scriptStatus,
            lessonDone: msg.lessonDone ?? p.lessonDone,
          }));
          break;
        case "config":
          setS((p) => ({ ...p, config: msg.config }));
          break;
        case "rules":
          setS((p) => ({ ...p, rules: { ok: msg.ok, errors: msg.errors, count: msg.count } }));
          break;
        case "graded":
          setS((p) => ({ ...p, grade: msg.grade }));
          break;
        case "inspect":
          setS((p) => ({ ...p, inspected: { packetId: msg.packetId, result: msg.result } }));
          break;
      }
    };
    w.postMessage({ type: "load", mode: JSON.parse(modeKey), speed: opts.speed } satisfies ToWorker);
    if (opts.startPaused) w.postMessage({ type: "pause" } satisfies ToWorker);
    if (opts.background) w.postMessage({ type: "background", on: true } satisfies ToWorker);
    worker.current = w;
    return () => {
      clearInterval(watchdog);
      w.terminate();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeKey, nonce]);

  const send = useCallback((msg: ToWorker) => worker.current?.postMessage(msg), []);
  const clearInspect = useCallback(() => setS((p) => ({ ...p, inspected: null })), []);
  /** Throw away the whole simulation and start a fresh one. */
  const restart = useCallback(() => setNonce((n) => n + 1), []);
  const clearScript = useCallback(() => setS((p) => ({ ...p, scriptLines: [] })), []);
  return { ...s, send, clearInspect, restart, clearScript };
}
