import { TRACK1_LESSONS } from "./track1";
import type { Lesson, Track } from "./types";

export const TRACKS: Track[] = [
  {
    id: "foundations",
    number: 1,
    title: "Networking Foundations",
    level: "Beginner",
    summary: "Start from zero. What a network is, IP addresses, packets and layers, latency, routing, ports, and what really happens when you load a page.",
    lessons: TRACK1_LESSONS,
  },
  {
    id: "data-moves",
    number: 2,
    title: "How Data Actually Moves",
    level: "Beginner",
    summary: "TCP in depth, UDP, DNS and HTTP from the inside.",
    lessons: [],
    planned: ["TCP reliability: sequence numbers and ACKs", "Retransmits and timeouts", "UDP and when to use it", "DNS in depth: records, caching, forwarding", "HTTP requests, responses and status codes"],
  },
  {
    id: "network-security",
    number: 3,
    title: "Network Security",
    level: "Intermediate",
    summary: "Firewalls, reconnaissance and the most common network attacks.",
    lessons: [],
    planned: ["Stateful firewalls and rule order", "Reconnaissance and port scanning", "Password attacks on exposed services", "Data exfiltration", "DNS tunneling"],
  },
  {
    id: "soc",
    number: 4,
    title: "SOC & Detection Engineering",
    level: "Intermediate",
    summary: "Logs, SIEM searching, writing detection rules and responding to incidents.",
    lessons: [],
    planned: ["Logs and telemetry", "Hunting in a SIEM", "Writing detection rules", "Thresholds, windows and false positives", "Incident response"],
  },
  {
    id: "ai-security",
    number: 5,
    title: "AI Agents & MCP Security",
    level: "Advanced",
    summary: "How AI agents use tools through MCP, and how attackers abuse it.",
    lessons: [],
    planned: ["What MCP is and how agents use tools", "JSON-RPC on the wire", "Gateway logging for agents", "Tool poisoning and rug pulls", "Defending agent toolchains"],
  },
];

export const ALL_LESSONS: Array<Lesson & { trackId: string }> = TRACKS.flatMap((t) => t.lessons.map((l) => ({ ...l, trackId: t.id })));

export function findLesson(id: string) {
  const i = ALL_LESSONS.findIndex((l) => l.id === id);
  if (i < 0) return null;
  const lesson = ALL_LESSONS[i];
  const track = TRACKS.find((t) => t.id === lesson.trackId)!;
  return { lesson, track, prev: ALL_LESSONS[i - 1] ?? null, next: ALL_LESSONS[i + 1] ?? null };
}
