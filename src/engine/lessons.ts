import type { Layer, TelemetryEvent } from "./types";
import type { World } from "./world";

// The checkable half of each course lesson's lab. The words (explanations,
// step instructions, hints, quizzes) live in src/curriculum. Here we only
// decide, from real telemetry and real player actions, when a step is done.

export type LabSignal =
  | { type: "telemetry"; e: TelemetryEvent }
  | { type: "action"; name: "inspect"; layers: Layer[] }
  | { type: "action"; name: "setLink"; linkId: string };

export interface LessonLab {
  background?: boolean;
  /** Steps can be completed in any order (e.g. inspecting packets while a page loads). */
  anyOrder?: boolean;
  setup?(world: World): void;
  steps: Array<(s: LabSignal, world: World) => boolean>;
}

const tel = (s: LabSignal) => (s.type === "telemetry" ? s.e : null);
const layersOf = (s: LabSignal) => (s.type === "action" && s.name === "inspect" ? s.layers : null);
const hasLayer = (s: LabSignal, name: string, pred: (f: Layer["fields"]) => boolean = () => true) =>
  !!layersOf(s)?.some((l) => l.name === name && pred(l.fields));

/** A successful echo reply that came back from `ip`. */
const replyFrom = (ip: string) => (s: LabSignal) => {
  const e = tel(s);
  return !!e && e.category === "icmp" && e.fields.rtt_ms !== undefined && e.fields.src === ip;
};

const pingSummary = (dst: string, pred: (f: TelemetryEvent["fields"]) => boolean) => (s: LabSignal) => {
  const e = tel(s);
  return !!e && e.fields.event === "ping_summary" && e.fields.dst === dst && pred(e.fields);
};

const portTest = (ip: string, port: number, result: string, from?: string) => (s: LabSignal) => {
  const e = tel(s);
  return !!e && e.fields.event === "port_test" && e.fields.dst === ip && e.fields.dst_port === port &&
    e.fields.result === result && (!from || e.fields.src === from);
};

const pageLoaded = (node: string, host?: string) => (s: LabSignal) => {
  const e = tel(s);
  return !!e && e.fields.event === "client_result" && e.fields.node === node && e.fields.status === 200 && (!host || e.fields.host === host);
};

const NEWS = "93.184.216.34";

export const LESSON_LABS: Record<string, LessonLab> = {
  "what-is-a-network": {
    background: true,
    anyOrder: true,
    steps: [
      replyFrom("172.16.0.20"),
      (s) => !!layersOf(s),
      pageLoaded("10.0.1.11"),
    ],
  },

  "ip-addresses": {
    steps: [
      replyFrom("10.0.1.11"),
      replyFrom(NEWS),
      (s) => {
        const e = tel(s);
        return !!e && e.category === "routing" && e.fields.dst === "10.0.1.99";
      },
    ],
  },

  "packets-and-layers": {
    anyOrder: true,
    steps: [
      pageLoaded("10.0.1.10", "intranet.corp"),
      (s) => hasLayer(s, "DNS"),
      (s) => hasLayer(s, "TCP", (f) => String(f.flags).includes("SYN")),
      (s) => hasLayer(s, "HTTP"),
    ],
  },

  "latency-bandwidth-loss": {
    steps: [
      pingSummary(NEWS, (f) => Number(f.avg_rtt_ms) > 80 && Number(f.avg_rtt_ms) < 86),
      pingSummary(NEWS, (f) => Number(f.avg_rtt_ms) > 200),
      pingSummary(NEWS, (f) => Number(f.loss_pct) > 0 && Number(f.loss_pct) < 100),
      pingSummary(NEWS, (f) => Number(f.sent) >= 10 && f.loss_pct === 0 && Number(f.avg_rtt_ms) < 90),
    ],
  },

  "routing-and-ttl": {
    steps: [
      (s) => tel(s)?.message.startsWith("From 10.0.1.1 ") ?? false,
      (s) => tel(s)?.message.startsWith("From 10.0.0.1 ") ?? false,
      (s) => tel(s)?.message.startsWith("From 203.0.113.1 ") ?? false,
      (s) => {
        const e = tel(s);
        return !!e && e.category === "routing" && e.fields.dst === NEWS && e.message.startsWith("No route");
      },
      replyFrom(NEWS),
    ],
  },

  "ports-and-services": {
    steps: [
      portTest("172.16.0.20", 80, "open"),
      portTest("172.16.0.20", 3306, "closed"),
      portTest("172.16.0.53", 80, "closed"),
      portTest("172.16.0.20", 3306, "filtered", "185.220.101.66"),
    ],
  },

  "page-load-journey": {
    anyOrder: true,
    steps: [
      pageLoaded("10.0.1.10"),
      (s) => hasLayer(s, "DNS", (f) => f.type === "query"),
      (s) => hasLayer(s, "TCP", (f) => String(f.flags) === "SYN"),
      (s) => hasLayer(s, "HTTP", (f) => f.method !== undefined),
      (s) => hasLayer(s, "TCP", (f) => String(f.flags).includes("FIN")),
    ],
  },
};
