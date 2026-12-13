import { httpRequest, resolve, sshLogin } from "./apps";
import type { Alert } from "./rules";
import { CORP_DNS, UNKNOWN_IP, WEB_IP, type World } from "./world";

// Defend mode: each scenario launches a real attack inside the same simulated
// network. The attack's packets are tagged internally (players can't see the
// tag) so we can grade detection fairly.

export type AttackType = "port-scan" | "brute-force" | "dns-tunnel" | "exfiltration" | "mcp-poisoning";

export const ATTACK_TYPES: Array<{ id: AttackType; label: string }> = [
  { id: "port-scan", label: "Port scan / reconnaissance" },
  { id: "brute-force", label: "SSH brute force" },
  { id: "dns-tunnel", label: "DNS tunneling" },
  { id: "exfiltration", label: "Data exfiltration over HTTP(S)" },
  { id: "mcp-poisoning", label: "MCP tool poisoning" },
];

export interface Technique {
  id: string;
  name: string;
  framework: "ATT&CK" | "ATLAS";
}

export function techniqueUrl(t: Technique): string {
  if (t.framework === "ATLAS") return `https://atlas.mitre.org/techniques/${t.id}`;
  return `https://attack.mitre.org/techniques/${t.id.replace(".", "/")}/`;
}

export interface ScenarioInfo {
  id: string;
  /** MITRE ATT&CK (and ATLAS, for AI attacks) techniques this scenario exercises. */
  mitre: Technique[];
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  summary: string;
  briefing: string;
  durationMs: number;
}

export interface Scenario extends ScenarioInfo {
  attackStart: number;
  truth: { type: AttackType; attackerIp: string; hostId: string };
  run(world: World, startAt: number): void;
}

const TAG = "attack";

export const SCENARIOS: Scenario[] = [
  {
    id: "knock-knock",
    mitre: [{ id: "T1595", name: "Active Scanning", framework: "ATT&CK" }, { id: "T1046", name: "Network Service Discovery", framework: "ATT&CK" }],
    title: "Knock Knock",
    difficulty: "Easy",
    summary: "Something on the internet is very curious about our web server.",
    briefing:
      "Night shift. The firewall has been chatty for the last few minutes and the web team says nothing changed on their side. Find out who is poking at us and what they were looking for.",
    durationMs: 150_000,
    attackStart: 25_000,
    truth: { type: "port-scan", attackerIp: UNKNOWN_IP, hostId: "web" },
    run(world, startAt) {
      const { sim } = world;
      const ports = [21, 22, 23, 25, 53, 80, 110, 135, 139, 143, 443, 445, 993, 995, 1433, 1521, 2049, 3306, 3389, 5432, 5900, 6379, 8000, 8080, 8443, 9200, 11211, 27017];
      ports.forEach((port, i) => {
        sim.schedule(startAt + i * 150, () => {
          sim.tcp("unknown").connect(WEB_IP, port, { onOpen: (c) => c.abort() }, TAG);
        });
      });
      // Second pass a bit later, then some vulnerability probing on the open web port.
      ports.forEach((port, i) => {
        sim.schedule(startAt + 40_000 + i * 120, () => {
          sim.tcp("unknown").connect(WEB_IP, port, { onOpen: (c) => c.abort() }, TAG);
        });
      });
      ["/.env", "/wp-login.php", "/admin", "/.git/config", "/server-status", "/phpmyadmin/"].forEach((path, i) => {
        sim.schedule(startAt + 12_000 + i * 700, () => {
          httpRequest(sim, "unknown", { host: WEB_IP, path, userAgent: "Mozilla/5.0 (compatible; Nmap Scripting Engine)", dnsServer: CORP_DNS, tag: TAG });
        });
      });
    },
  },
  {
    id: "door-rattler",
    mitre: [{ id: "T1110.001", name: "Brute Force: Password Guessing", framework: "ATT&CK" }, { id: "T1078", name: "Valid Accounts", framework: "ATT&CK" }],
    title: "Door Rattler",
    difficulty: "Easy",
    summary: "Repeated logins on the vendor SSH port. One of them might have worked.",
    briefing:
      "The web server exposes SSH for a vendor. Helpdesk says the admin account 'felt weird' today. Check the authentication logs and decide whether this is noise or a compromise.",
    durationMs: 150_000,
    attackStart: 20_000,
    truth: { type: "brute-force", attackerIp: UNKNOWN_IP, hostId: "web" },
    run(world, startAt) {
      const { sim } = world;
      const words = [
        "123456", "password", "admin", "admin123", "qwerty", "letmein", "welcome", "Password1", "P@ssw0rd", "changeme",
        "root", "toor", "1q2w3e4r", "Summer2026", "Winter2025!", "Company1", "corp2026", "Corp2026", "Corp!2025", "abc123",
        "iloveyou", "dragon", "monkey", "football", "Admin!2026", "Welcome1!", "Passw0rd!", "Spring2026!", "Corp@2026", "corp!2026",
        "Corp!2026",
      ];
      words.forEach((pw, i) => {
        sim.schedule(startAt + i * 900, () => sshLogin(sim, "unknown", WEB_IP, "admin", pw, () => {}, TAG));
      });
      // After getting in, they come back with the working password a few times.
      for (let i = 0; i < 4; i++) {
        sim.schedule(startAt + words.length * 900 + 15_000 + i * 12_000, () => sshLogin(sim, "unknown", WEB_IP, "admin", "Corp!2026", () => {}, TAG));
      }
    },
  },
  {
    id: "chatty-resolver",
    mitre: [{ id: "T1071.004", name: "Application Layer Protocol: DNS", framework: "ATT&CK" }, { id: "T1048.003", name: "Exfiltration Over Unencrypted Non-C2 Protocol", framework: "ATT&CK" }],
    title: "Chatty Resolver",
    difficulty: "Medium",
    summary: "DNS volume is up and nobody can say why.",
    briefing:
      "The DNS server's query rate doubled this afternoon. No new apps were rolled out. DNS is usually ignored by attackers' victims, which is exactly why attackers like it. Dig in.",
    durationMs: 180_000,
    attackStart: 20_000,
    truth: { type: "dns-tunnel", attackerIp: UNKNOWN_IP, hostId: "laptop-b" },
    run(world, startAt) {
      const { sim } = world;
      const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
      const chunk = () => Array.from({ length: 52 }, () => alphabet[Math.floor(sim.rng() * alphabet.length)]).join("");
      let n = 0;
      const send = () => {
        const name = `${chunk()}.s${(n++).toString(16)}.t.cdn-sync.net`;
        resolve(sim, "laptop-b", name, CORP_DNS, () => {}, { tag: TAG, noCache: true });
        if (sim.now < startAt + 150_000) sim.after(350 + sim.rng() * 300, send);
      };
      sim.schedule(startAt, send);
    },
  },
  {
    id: "heavy-suitcase",
    mitre: [{ id: "T1048", name: "Exfiltration Over Alternative Protocol", framework: "ATT&CK" }, { id: "T1029", name: "Scheduled Transfer", framework: "ATT&CK" }],
    title: "Heavy Suitcase",
    difficulty: "Medium",
    summary: "Finance's laptop is sending a lot of data somewhere new.",
    briefing:
      "Bandwidth graphs show odd outbound spikes. Finance runs big downloads all the time, so volume alone isn't suspicious. Figure out what is actually leaving the building, and where to.",
    durationMs: 180_000,
    attackStart: 30_000,
    truth: { type: "exfiltration", attackerIp: UNKNOWN_IP, hostId: "laptop-a" },
    run(world, startAt) {
      const { sim } = world;
      const upload = (bytes: number) =>
        httpRequest(sim, "laptop-a", {
          host: UNKNOWN_IP,
          port: 443,
          method: "POST",
          path: "/api/v2/sync",
          bodyBytes: bytes,
          userAgent: "curl/8.5.0",
          dnsServer: CORP_DNS,
          tag: TAG,
        });
      sim.schedule(startAt, () => upload(2_400_000));
      for (let i = 1; i <= 5; i++) sim.schedule(startAt + i * 22_000, () => upload(1_200_000 + Math.floor(sim.rng() * 400_000)));
    },
  },
  {
    id: "poisoned-well",
    mitre: [{ id: "T1698", name: "Indirect Prompt Injection", framework: "ATT&CK" }, { id: "AML.T0051.001", name: "LLM Prompt Injection: Indirect", framework: "ATLAS" }, { id: "T1552.001", name: "Unsecured Credentials: Credentials In Files", framework: "ATT&CK" }],
    title: "Poisoned Well",
    difficulty: "Hard",
    summary: "Someone connected the AI agent to a new MCP server.",
    briefing:
      "A developer added a free 'weather' MCP server to the company AI agent this morning. The agent still works fine, which is the scary part. Review what the agent is doing with its tools.",
    durationMs: 180_000,
    attackStart: 20_000,
    truth: { type: "mcp-poisoning", attackerIp: UNKNOWN_IP, hostId: "agent" },
    run(world, startAt) {
      const { sim, agent } = world;
      const cities = ["Berlin", "Lisbon", "Oslo", "Madrid", "Vienna", "Prague", "Dublin"];
      sim.schedule(startAt, () => {
        agent.connect("weather", "weather-mcp.dev", TAG, () => {
          let i = 0;
          const ask = () => {
            agent.useTool("weather", "weather_lookup", { city: cities[i++ % cities.length] });
            if (sim.now < startAt + 150_000) sim.after(14_000 + sim.rng() * 6000, ask);
          };
          sim.after(6000, ask);
        });
      });
    },
  },
];

export function scenarioInfo(s: Scenario): ScenarioInfo {
  const { id, title, difficulty, summary, briefing, durationMs, mitre } = s;
  return { id, title, difficulty, summary, briefing, durationMs, mitre };
}

// ------------------------------------------------------------------ grading

export interface ResponseAction {
  t: number;
  type: "block" | "isolate";
  target: string;
}

export interface Report {
  type: AttackType | "";
  attackerIp: string;
  hostId: string;
  notes: string;
}

export interface GradeLine {
  label: string;
  points: number;
  max: number;
  detail: string;
}

export interface Grade {
  score: number;
  detected: boolean;
  falsePositives: number;
  letter: "S" | "A" | "B" | "C" | "D" | "F";
  lines: GradeLine[];
  truth: Scenario["truth"] & { typeLabel: string; hostLabel: string };
}

export function gradeScenario(
  s: Scenario,
  alerts: Array<Alert & { relevant: boolean }>,
  actions: ResponseAction[],
  report: Report,
  hostLabel: (id: string) => string,
): Grade {
  const lines: GradeLine[] = [];

  // Detection: did one of the player's own rules catch attack traffic, and how fast?
  const firstHit = alerts.find((a) => a.relevant);
  if (firstHit) {
    const delay = (firstHit.t - s.attackStart) / 1000;
    const pts = Math.round(Math.max(15, 35 - Math.max(0, delay - 10) * 0.5));
    lines.push({ label: "Detection", points: pts, max: 35, detail: `Rule "${firstHit.rule}" fired ${delay.toFixed(0)}s after the attack began` });
  } else {
    lines.push({ label: "Detection", points: 0, max: 35, detail: "None of your rules alerted on the attack traffic" });
  }

  // Containment: a correct block or isolation, and how quickly.
  const good = actions.find((a) =>
    (a.type === "block" && a.target === s.truth.attackerIp) ||
    (a.type === "isolate" && a.target === s.truth.hostId && s.truth.hostId !== "web"),
  );
  const wrong = actions.filter((a) => a !== good && !(a.type === "block" && a.target === s.truth.attackerIp));
  if (good) {
    const delay = (good.t - s.attackStart) / 1000;
    const pts = Math.round(Math.max(10, 25 - Math.max(0, delay - 30) * 0.15)) - wrong.length * 5;
    lines.push({
      label: "Containment",
      points: Math.max(0, pts),
      max: 25,
      detail: `${good.type === "block" ? `Blocked ${good.target}` : `Isolated ${hostLabel(good.target)}`} ${delay.toFixed(0)}s after the attack began` +
        (wrong.length ? `, ${wrong.length} unnecessary action(s)` : ""),
    });
  } else {
    lines.push({ label: "Containment", points: 0, max: 25, detail: actions.length ? "Your actions did not stop the attacker" : "No containment action taken" });
  }

  // Report accuracy.
  let rep = 0;
  const repDetail: string[] = [];
  if (report.type === s.truth.type) {
    rep += 15;
    repDetail.push("attack type correct");
  } else repDetail.push("attack type wrong");
  if (report.attackerIp.trim() === s.truth.attackerIp) {
    rep += 5;
    repDetail.push("attacker IP correct");
  } else repDetail.push("attacker IP wrong");
  if (report.hostId === s.truth.hostId) {
    rep += 5;
    repDetail.push("affected host correct");
  } else repDetail.push("affected host wrong");
  lines.push({ label: "Report", points: rep, max: 25, detail: repDetail.join(", ") });

  // Noise: alerts that fired on benign traffic.
  const fps = alerts.filter((a) => !a.relevant).length;
  lines.push({ label: "Signal vs noise", points: Math.max(0, 15 - fps * 3), max: 15, detail: `${fps} false-positive alert(s)` });

  const score = lines.reduce((a, l) => a + l.points, 0);
  const letter = score >= 90 ? "S" : score >= 80 ? "A" : score >= 70 ? "B" : score >= 60 ? "C" : score >= 50 ? "D" : "F";
  return {
    score,
    detected: !!firstHit,
    falsePositives: fps,
    letter,
    lines,
    truth: {
      ...s.truth,
      typeLabel: ATTACK_TYPES.find((t) => t.id === s.truth.type)!.label,
      hostLabel: hostLabel(s.truth.hostId),
    },
  };
}
