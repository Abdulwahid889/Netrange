// Career progression: XP, levels and achievements. Pure logic, no browser APIs,
// so it can be unit tested. The browser wrapper lives in career.ts.

export interface CareerState {
  xp: number;
  /** One-time XP awards already given, by key. */
  awarded: Record<string, number>;
  /** Unlocked achievements, by id, with the time unlocked. */
  achievements: Record<string, number>;
  stats: Record<string, number>;
  lessons: string[];
  missions: string[];
  challenges: string[];
  scenarioBest: Record<string, { score: number; letter: string }>;
  log: Array<{ t: number; text: string; xp: number }>;
}

export const EMPTY_CAREER: CareerState = {
  xp: 0,
  awarded: {},
  achievements: {},
  stats: {},
  lessons: [],
  missions: [],
  challenges: [],
  scenarioBest: {},
  log: [],
};

export const LEVELS = [
  { level: 1, title: "Trainee", xp: 0 },
  { level: 2, title: "Junior Analyst", xp: 100 },
  { level: 3, title: "Network Apprentice", xp: 250 },
  { level: 4, title: "Packet Reader", xp: 450 },
  { level: 5, title: "SOC Analyst I", xp: 700 },
  { level: 6, title: "SOC Analyst II", xp: 1000 },
  { level: 7, title: "Detection Engineer", xp: 1400 },
  { level: 8, title: "Incident Responder", xp: 1900 },
  { level: 9, title: "Threat Hunter", xp: 2500 },
  { level: 10, title: "Network Defender", xp: 3200 },
];

export function levelFor(xp: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++;
  const cur = LEVELS[i];
  const next = LEVELS[i + 1];
  return {
    level: cur.level,
    title: cur.title,
    floor: cur.xp,
    next: next?.xp ?? null,
    progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1,
  };
}

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  icon: string;
  xp: number;
  check: (s: CareerState) => boolean;
}

const stat = (s: CareerState, k: string) => s.stats[k] ?? 0;
const cleared = (s: CareerState, min: number) => Object.values(s.scenarioBest).filter((b) => b.score >= min).length;

export const TRACK1_LESSON_COUNT = 7;
export const MISSION_COUNT = 4;
export const SCENARIO_COUNT = 5;

export const ACHIEVEMENTS: Achievement[] = [
  { id: "hello-network", title: "Hello, Network", desc: "Send your first ping.", icon: "📡", xp: 15, check: (s) => stat(s, "pings") >= 1 },
  { id: "cable-cutter", title: "Cable Cutter", desc: "Cut a network cable and watch what breaks.", icon: "✂️", xp: 10, check: (s) => stat(s, "cablesCut") >= 1 },
  { id: "packet-whisperer", title: "Packet Whisperer", desc: "Open 10 packets in the packet inspector.", icon: "🔍", xp: 25, check: (s) => stat(s, "inspected") >= 10 },
  { id: "day-one", title: "Day One", desc: "Complete your first lesson.", icon: "📘", xp: 20, check: (s) => s.lessons.length >= 1 },
  { id: "perfect-score", title: "Perfect Score", desc: "Get every question right on a lesson quiz.", icon: "💯", xp: 25, check: (s) => stat(s, "perfectQuizzes") >= 1 },
  { id: "foundations", title: "Foundations Complete", desc: "Finish all of Track 1: Networking Foundations.", icon: "🎓", xp: 150, check: (s) => s.lessons.length >= TRACK1_LESSON_COUNT },
  { id: "troubleshooter", title: "Troubleshooter", desc: "Fix all four broken-network missions.", icon: "🛠️", xp: 100, check: (s) => s.missions.length >= MISSION_COUNT },
  { id: "shell-access", title: "Shell Access", desc: "Run your first terminal command.", icon: "⌨️", xp: 10, check: (s) => stat(s, "commands") >= 1 },
  { id: "pipe-dream", title: "Pipe Dream", desc: "Run a terminal pipeline with 3 or more commands.", icon: "🔗", xp: 25, check: (s) => stat(s, "pipelines3") >= 1 },
  { id: "know-your-enemy", title: "Know Your Enemy", desc: "Look up an IP in the threat intel feed.", icon: "🕵️", xp: 10, check: (s) => stat(s, "intel") >= 1 },
  { id: "first-catch", title: "First Catch", desc: "Detect a real attack with a rule you wrote.", icon: "🎣", xp: 30, check: (s) => stat(s, "detections") >= 1 },
  { id: "signal-over-noise", title: "Signal Over Noise", desc: "Close a case with a detection and zero false positives.", icon: "🎯", xp: 40, check: (s) => stat(s, "cleanShifts") >= 1 },
  { id: "s-rank", title: "S-Rank Analyst", desc: "Earn an S grade on a SOC scenario.", icon: "🏆", xp: 75, check: (s) => Object.values(s.scenarioBest).some((b) => b.letter === "S") },
  { id: "poison-control", title: "Poison Control", desc: "Clear 'Poisoned Well' with a B or better.", icon: "🧪", xp: 60, check: (s) => (s.scenarioBest["poisoned-well"]?.score ?? 0) >= 70 },
  { id: "threat-hunter", title: "Threat Hunter", desc: "Clear all five SOC scenarios with a B or better.", icon: "🛡️", xp: 200, check: (s) => cleared(s, 70) >= SCENARIO_COUNT },
  { id: "hello-code", title: "Hello, Code", desc: "Pass your first Code Lab challenge.", icon: "💻", xp: 20, check: (s) => s.challenges.length >= 1 },
  { id: "automator", title: "Automator", desc: "Pass the Auto-Responder challenge.", icon: "🤖", xp: 50, check: (s) => s.challenges.includes("auto-responder") },
];

export type CareerEvent =
  | { type: "award"; key: string; xp: number; label: string }
  | { type: "stat"; name: string; by?: number }
  | { type: "lesson"; id: string; title: string }
  | { type: "mission"; id: string; title: string }
  | { type: "challenge"; id: string; title: string }
  | { type: "scenario"; id: string; title: string; score: number; letter: string; detected: boolean; falsePositives: number };

export type Toast =
  | { kind: "xp"; text: string; xp: number }
  | { kind: "achievement"; title: string; desc: string; icon: string; xp: number }
  | { kind: "level"; level: number; title: string };

/** Apply one event. Returns the new state and the popups to show. Never mutates its input. */
export function applyCareer(prev: CareerState, ev: CareerEvent, now = Date.now()): { state: CareerState; toasts: Toast[] } {
  const s: CareerState = structuredClone(prev);
  const toasts: Toast[] = [];
  const startLevel = levelFor(s.xp).level;

  const give = (key: string, xp: number, text: string) => {
    if (s.awarded[key] !== undefined || xp <= 0) return;
    s.awarded[key] = xp;
    s.xp += xp;
    s.log.unshift({ t: now, text, xp });
    toasts.push({ kind: "xp", text, xp });
  };

  switch (ev.type) {
    case "award":
      give(ev.key, ev.xp, ev.label);
      break;
    case "stat":
      s.stats[ev.name] = (s.stats[ev.name] ?? 0) + (ev.by ?? 1);
      break;
    case "lesson":
      if (!s.lessons.includes(ev.id)) s.lessons.push(ev.id);
      give(`lesson:${ev.id}`, 60, `Lesson complete: ${ev.title}`);
      break;
    case "mission":
      if (!s.missions.includes(ev.id)) s.missions.push(ev.id);
      give(`mission:${ev.id}`, 75, `Mission fixed: ${ev.title}`);
      break;
    case "challenge":
      if (!s.challenges.includes(ev.id)) s.challenges.push(ev.id);
      give(`challenge:${ev.id}`, 60, `Challenge passed: ${ev.title}`);
      break;
    case "scenario": {
      const best = s.scenarioBest[ev.id]?.score ?? 0;
      if (ev.score > best) {
        // XP only for improving your best score, so replaying can't be farmed.
        s.scenarioBest[ev.id] = { score: ev.score, letter: ev.letter };
        s.xp += ev.score - best;
        s.log.unshift({ t: now, text: `${ev.title}: grade ${ev.letter} (${ev.score}/100)`, xp: ev.score - best });
        toasts.push({ kind: "xp", text: `${ev.title}: grade ${ev.letter}`, xp: ev.score - best });
      }
      if (ev.detected) s.stats.detections = (s.stats.detections ?? 0) + 1;
      if (ev.detected && ev.falsePositives === 0) s.stats.cleanShifts = (s.stats.cleanShifts ?? 0) + 1;
      break;
    }
  }

  for (const a of ACHIEVEMENTS) {
    if (s.achievements[a.id] !== undefined || !a.check(s)) continue;
    s.achievements[a.id] = now;
    s.xp += a.xp;
    s.log.unshift({ t: now, text: `Achievement: ${a.title}`, xp: a.xp });
    toasts.push({ kind: "achievement", title: a.title, desc: a.desc, icon: a.icon, xp: a.xp });
  }

  const lvl = levelFor(s.xp);
  if (lvl.level > startLevel) toasts.push({ kind: "level", level: lvl.level, title: lvl.title });
  s.log = s.log.slice(0, 50);
  return { state: s, toasts };
}
