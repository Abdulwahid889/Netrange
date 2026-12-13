import { SCENARIOS } from "./scenarios";
import type { Session } from "./session";
import { UNKNOWN_IP } from "./world";

// Code Lab challenges: write real JavaScript against the live network.
// Each challenge checks the value your script returns (or what it did).

export interface ChallengeInfo {
  id: string;
  number: number;
  title: string;
  topic: string;
  summary: string;
  /** Node the script runs on. */
  from: string;
  /** Player may pick another machine (scratchpad only). */
  fromSelectable: boolean;
  brief: string;
  hints: string[];
  starter: string;
}

export interface Verdict {
  pass: boolean;
  message: string;
}

export interface Challenge extends ChallengeInfo {
  background?: boolean;
  onRun?(session: Session): void;
  check?(result: unknown, session: Session): Verdict;
}

const sameSet = (a: unknown, b: number[]) =>
  Array.isArray(a) && a.length === b.length && [...a].map(Number).sort((x, y) => x - y).every((v, i) => v === [...b].sort((x, y) => x - y)[i]);

export const CHALLENGES: Challenge[] = [
  {
    id: "hello-packet",
    number: 1,
    title: "Hello, Packet",
    topic: "async/await · ICMP",
    summary: "Your first script: ping a server and measure it.",
    from: "laptop-a",
    fromSelectable: false,
    brief:
      "Scripts run on a machine in the network (here: Laptop A) and talk to it through the `net` object. Every call is async and runs in simulated time. Ping the News Site 5 times and return the average round-trip time in milliseconds.",
    hints: [
      "net.ping(ip, { count }) resolves to an object. print() it to see what's inside.",
      "The value you want is already computed for you: result.avgMs",
      "Sanity check: add up the cable latencies between Laptop A and the News Site, then double it.",
    ],
    starter: `// Ping the News Site 5 times and return the average round-trip time (ms).
// The News Site is at 93.184.216.34

const result = await net.ping("93.184.216.34", { count: 5 });
print(result);

return 0; // <- return the average RTT instead
`,
    check(result) {
      if (typeof result !== "number") return { pass: false, message: `Expected a number, got ${typeof result}.` };
      if (Math.abs(result - 82) < 1.5) return { pass: true, message: `${result} ms. Correct: 2 + 1 + 20 + 18 = 41 ms each way, 82 ms round trip.` };
      return { pass: false, message: `${result} isn't the average RTT. Print the ping result and look again.` };
    },
  },
  {
    id: "port-scanner",
    number: 2,
    title: "Build a Port Scanner",
    topic: "TCP handshake · concurrency",
    summary: "Write the tool every pentester starts with.",
    from: "laptop-a",
    fromSelectable: false,
    brief:
      "A TCP connect scan tries to open a connection: a SYN-ACK means the port is open, a RST means closed. From Laptop A, find every open TCP port from 1 to 1024 on the Web Server (172.16.0.20) and return them as an array, e.g. [22, 80].",
    hints: [
      "net.scan(ip, port) resolves to \"open\", \"closed\" or \"filtered\".",
      "A plain for loop with await works, but scans one port at a time. Watch the clock.",
      "Faster: start a batch of scans and await them together with Promise.all, 64 ports at a time.",
    ],
    starter: `// Find every open TCP port from 1 to 1024 on the Web Server.
// Return a sorted array of port numbers.

const target = "172.16.0.20";
const open = [];

for (let port = 1; port <= 1024; port++) {
  // const state = await net.scan(target, port);
  // TODO: collect the open ones
}

print("open ports:", open);
return open;
`,
    check(result) {
      if (sameSet(result, [22, 80])) return { pass: true, message: "Found sshd on 22 and the web server on 80. Everything else answered with a RST." };
      return { pass: false, message: `Got ${JSON.stringify(result)}. Expected the two ports the web server listens on.` };
    },
  },
  {
    id: "outside-in",
    number: 3,
    title: "The View From Outside",
    topic: "Firewalls · closed vs filtered",
    summary: "Scan the company from the attacker's machine.",
    from: "unknown",
    fromSelectable: false,
    brief:
      "This script runs on the Unknown Host out on the internet. Scan the Web Server's common ports and sort them into open, closed and filtered. Compare with the inside view: the firewall changes the answer.",
    hints: [
      "Filtered means nothing came back at all. The firewall silently dropped the SYN, so the scan waits for its timeout.",
      "Closed means the server itself answered with a RST. From outside, does anything get that far?",
      "Return an object shaped like { open: [...], closed: [...], filtered: [...] }.",
    ],
    starter: `// You're on the attacker's machine (185.220.101.66).
// Classify each port on the Web Server as open, closed or filtered.

const target = "172.16.0.20";
const ports = [21, 22, 23, 25, 80, 443, 3306, 8080];
const result = { open: [], closed: [], filtered: [] };

// TODO: scan each port and push it into the right list

print(result);
return result;
`,
    check(result) {
      const r = result as { open?: unknown; closed?: unknown; filtered?: unknown } | null;
      if (!r || typeof r !== "object") return { pass: false, message: "Return an object with open, closed and filtered arrays." };
      if (sameSet(r.open, [22, 80]) && sameSet(r.closed, []) && sameSet(r.filtered, [21, 23, 25, 443, 3306, 8080])) {
        return { pass: true, message: "Only 22 and 80 are allowed in. Everything else is dropped by 'Default deny inbound', so it looks filtered, not closed." };
      }
      return { pass: false, message: `Got ${JSON.stringify(r)}. Check the firewall policy in the sandbox to see what's allowed in.` };
    },
  },
  {
    id: "auto-responder",
    number: 4,
    title: "Auto-Responder",
    topic: "Detection as code · SOAR",
    summary: "Write code that catches a brute-force attack and blocks it.",
    from: "laptop-b",
    fromSelectable: false,
    background: true,
    brief:
      "About 15 simulated seconds after you press Run, someone starts guessing SSH passwords on the Web Server. Write a handler that watches auth logs and blocks the attacker automatically. Don't block the real admin on Laptop B (10.0.1.11): they mistype their password sometimes.",
    hints: [
      "net.on(\"auth\", e => ...) gets every SSH login. Look at e.fields.src and e.fields.result.",
      "Keep a list of failure timestamps (e.t) per source IP and drop the ones older than 30 seconds.",
      "Block when one IP has 5 or more failures in the window, and only block each IP once.",
    ],
    starter: `// Block SSH brute-forcers automatically.
const failures = {}; // ip -> [timestamps]
const blocked = new Set();

net.on("auth", (e) => {
  print(e.message);
  // TODO: count failures per e.fields.src within a 30s window
  // TODO: net.block(ip) when one IP reaches 5 failures
});

// Keep the script running for 2 simulated minutes.
await net.sleep(120_000);
`,
    onRun(session) {
      const attack = SCENARIOS.find((s) => s.id === "door-rattler")!;
      const start = session.world.sim.now + 15_000;
      session.challengeState.attackStart = start;
      attack.run(session.world, start);
    },
    check(_result, session) {
      const start = Number(session.challengeState.attackStart ?? 0);
      const blocks = session.actions.filter((a) => a.type === "block" && a.t >= start - 15_000);
      const good = blocks.find((a) => a.target === UNKNOWN_IP);
      const wrong = blocks.filter((a) => a.target !== UNKNOWN_IP);
      if (wrong.length) return { pass: false, message: `You blocked ${wrong.map((w) => w.target).join(", ")}. That's not the attacker: a real person just lost access.` };
      if (!good) return { pass: false, message: "The attacker was never blocked." };
      const delay = (good.t - start) / 1000;
      return { pass: true, message: `Blocked ${UNKNOWN_IP} ${delay.toFixed(1)}s into the attack, and the admin kept working. That's detection as code.` };
    },
  },
  {
    id: "scratchpad",
    number: 5,
    title: "Scratchpad",
    topic: "Free coding",
    summary: "No grading. Pick any machine and build whatever you want.",
    from: "laptop-a",
    fromSelectable: true,
    background: false,
    brief: "Free play. Pick the machine your script runs on and use any part of the net API. Ideas: a traceroute (ping with growing TTL), a ping sweep of the DMZ, a DNS lookup tool, or a script that floods a link and watches latency climb.",
    hints: [
      "Traceroute: loop ttl from 1 to 6 and look at the TTL-exceeded log lines.",
      "net.on(\"*\", e => print(e.category, e.message)) prints everything happening on the network.",
    ],
    starter: `// Scratchpad. Try a traceroute to the News Site:
for (let ttl = 1; ttl <= 5; ttl++) {
  const r = await net.ping("93.184.216.34", { count: 1, ttl });
  print(\`ttl=\${ttl}\`, r.received ? \`reached in \${r.avgMs} ms\` : "expired on the way (see telemetry)");
}
`,
  },
];

export function challengeInfo(c: Challenge): ChallengeInfo {
  const { id, number, title, topic, summary, from, fromSelectable, brief, hints, starter } = c;
  return { id, number, title, topic, summary, from, fromSelectable, brief, hints, starter };
}
