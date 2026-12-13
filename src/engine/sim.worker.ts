/// <reference lib="webworker" />
// Runs the simulation off the main thread. The UI only sends commands and
// draws snapshots, so heavy simulation never makes the page stutter.

import type { FromWorker, ToWorker, WorldConfig } from "./protocol";
import { Session } from "./session";

const ctx = self as unknown as DedicatedWorkerGlobalScope;

let session: Session | null = null;
let speed = 0.02;
let playing = true;

function post(msg: FromWorker) {
  ctx.postMessage(msg);
}

function config(): WorldConfig {
  const w = session!.world;
  return {
    firewall: w.sim.firewallRules.map((r) => ({ ...r })),
    dns: Object.fromEntries(w.dns.records),
    background: w.backgroundOn,
  };
}

ctx.onmessage = (ev: MessageEvent<ToWorker>) => {
  const msg = ev.data;
  if (msg.type === "load") {
    session = new Session(msg.mode, msg.seed ?? 42);
    speed = msg.speed ?? speed;
    playing = true;
    const info = session.info;
    post({
      type: "init",
      nodes: [...session.world.sim.nodes.values()],
      snapshot: session.world.sim.snapshot(),
      config: config(),
      mission: info.mission,
      scenario: info.scenario,
      challenge: info.challenge,
      speed,
    });
    return;
  }
  if (!session) return;
  const { world } = session;
  switch (msg.type) {
    case "ping":
      world.sim.ping(msg.from, msg.dstIp, msg.opts);
      break;
    case "browse":
      world.browse(msg.from, msg.url);
      break;
    case "setLink":
      world.sim.setLink(msg.id, msg.patch);
      session.lessonSignal({ type: "action", name: "setLink", linkId: msg.id });
      break;
    case "launchAttack":
      session.launchAttack(msg.id);
      break;
    case "portTest":
      session.portTest(msg.from, msg.ip, msg.port);
      break;
    case "setFirewall":
      world.sim.setFirewallRules(msg.rules);
      post({ type: "config", config: config() });
      break;
    case "setDns":
      world.dns.records.clear();
      for (const [k, v] of Object.entries(msg.records)) world.dns.records.set(k.trim().toLowerCase(), v.trim());
      world.sim.emit("DNS Server", "dns", "info", `Zone updated (${world.dns.records.size} records)`, { event: "zone_change" });
      post({ type: "config", config: config() });
      break;
    case "background":
      if (msg.on) world.startBackground();
      else world.backgroundOn = false;
      post({ type: "config", config: config() });
      break;
    case "setRules": {
      const r = session.setRules(msg.yaml);
      post({ type: "rules", ...r });
      break;
    }
    case "block":
      session.block(msg.ip);
      post({ type: "config", config: config() });
      break;
    case "isolate":
      session.isolate(msg.nodeId);
      break;
    case "report": {
      const grade = session.submitReport(msg.report);
      if (grade) {
        playing = false;
        post({ type: "graded", grade });
      }
      break;
    }
    case "inspect": {
      const result = world.sim.inspect(msg.packetId);
      if (result) session.lessonSignal({ type: "action", name: "inspect", layers: result.layers });
      post({ type: "inspect", packetId: msg.packetId, result });
      break;
    }
    case "runScript":
      playing = true;
      void session.runScript(msg.code, msg.from);
      break;
    case "stopScript":
      session.stopScript();
      break;
    case "play":
      playing = true;
      break;
    case "pause":
      playing = false;
      break;
    case "speed":
      speed = msg.value;
      break;
  }
};

let last = performance.now();
setInterval(() => {
  const real = performance.now();
  const dt = Math.min(real - last, 100);
  last = real;
  if (!session) return;
  if (playing) session.world.sim.runUntil(session.world.sim.now + dt * speed);
  const { telemetry, alerts, missionComplete, scriptLines, scriptStatus, lessonDone } = session.drain();
  post({ type: "tick", snapshot: session.world.sim.snapshot(), telemetry, alerts, playing, speed, missionComplete, scriptLines, scriptStatus, lessonDone });
}, 16);
