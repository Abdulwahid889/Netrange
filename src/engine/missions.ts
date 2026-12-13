import type { TelemetryEvent } from "./types";
import type { World } from "./world";

// Learn mode: guided missions. Each one breaks something in the network,
// and the player fixes it with the real tools (ping, browse, firewall, DNS, links).
// Success is checked against the live telemetry stream, never faked.

export interface MissionInfo {
  id: string;
  number: number;
  title: string;
  topic: string;
  summary: string;
  briefing: string;
  objectives: string[];
  hints: string[];
  lesson: string;
}

export interface Mission extends MissionInfo {
  setup(world: World): void;
  check(e: TelemetryEvent, world: World): boolean;
}

export const MISSIONS: Mission[] = [
  {
    id: "first-contact",
    number: 1,
    title: "First Contact",
    topic: "ICMP · latency · TTL",
    summary: "Send your first packets and learn to read a ping.",
    briefing:
      "Welcome to the network team. Before you fix anything, learn to see it. Every machine on this map is running a real network stack. Your first tool is ping: it sends an ICMP echo request and times the reply.",
    objectives: [
      "Ping the News Site (93.184.216.34) from Laptop A and get replies.",
      "Then ping it again with TTL = 3 and watch a router throw the packet away.",
    ],
    hints: [
      "Pick Laptop A in 'From', News Site in 'To', press Send ping.",
      "Round trip time = every link's latency, there and back. Add up the numbers on the cables.",
      "TTL drops by one at every router or firewall. When it hits zero, that router sends back 'time exceeded'. That's how traceroute maps a path.",
    ],
    lesson: "Latency is physics plus queueing. TTL is a hop counter. Traceroute is just ping with a growing TTL.",
    setup() {},
    check(e) {
      return e.category === "icmp" && e.level === "warn" && e.message.includes("Time to live exceeded");
    },
  },
  {
    id: "website-down",
    number: 2,
    title: "The Website Is Down",
    topic: "Firewalls · TCP handshake",
    summary: "Finance can't open news.example. Everything else works.",
    briefing:
      "Ticket #4471 from Finance: 'news.example won't load, it just spins'. DNS works, ping works, the site is up for everyone outside. Something between Laptop A and the internet is eating the connection.",
    objectives: ["Load http://news.example/ from Laptop A successfully (HTTP 200)."],
    hints: [
      "Browse to the site and watch the packets. Does the SYN make it past the firewall?",
      "A TCP client that never gets a SYN-ACK retries the SYN, then gives up with 'connection timed out'.",
      "Open the firewall policy. Rules are checked top to bottom and the first match wins.",
    ],
    lesson: "Firewalls drop silently, so 'it just spins' usually means a DENY, not a dead server. Rule order matters: first match wins.",
    setup(world) {
      world.sim.setFirewallRules([
        { id: "legacy-80", action: "deny", direction: "out", proto: "tcp", dstPort: 80, note: "Legacy (2019): block plain HTTP" },
        ...world.sim.firewallRules,
      ]);
    },
    check(e) {
      return e.category === "http" && e.fields.event === "client_result" && e.fields.node === "10.0.1.10" && e.fields.host === "news.example" && e.fields.status === 200;
    },
  },
  {
    id: "wrong-address",
    number: 3,
    title: "Wrong Address",
    topic: "DNS · A records",
    summary: "The intranet vanished after last night's DNS change.",
    briefing:
      "Someone 'cleaned up' DNS last night. This morning nobody can reach intranet.corp, but the web server is healthy and answering on 172.16.0.20.",
    objectives: ["Load http://intranet.corp/ from Laptop A successfully (HTTP 200)."],
    hints: [
      "Browse to intranet.corp and read the DNS log line. What IP did the DNS server hand out?",
      "Try browsing to http://172.16.0.20/ directly. If that works, the server is fine and DNS is lying.",
      "Fix the A record in the DNS editor. The laptop caches answers for 30 seconds, so a bad answer can stick around briefly.",
    ],
    lesson: "Names are just pointers. When DNS points to the wrong place, every app fails in confusing ways, so check the answer DNS actually gave first.",
    setup(world) {
      world.dns.records.set("intranet.corp", "172.16.0.99");
    },
    check(e) {
      return e.category === "http" && e.fields.event === "client_result" && e.fields.node === "10.0.1.10" && e.fields.host === "intranet.corp" && e.fields.status === 200;
    },
  },
  {
    id: "flaky-link",
    number: 4,
    title: "Flaky Link",
    topic: "Packet loss · TCP retransmits",
    summary: "Internet access is slow and unreliable for everyone.",
    briefing:
      "Everyone says 'the internet is slow'. Pages load, eventually. One cable in the path is dropping a lot of packets, and TCP is hiding the damage by retransmitting. Find the bad link and fix it.",
    objectives: ["Run a ping of at least 10 packets from Laptop A to the News Site with 0% packet loss."],
    hints: [
      "Load http://news.example/ and look for 'Retransmitting segment' in the console. That's TCP recovering lost packets.",
      "Ping hop by hop: the Office Router (10.0.1.1), the Firewall (10.0.0.1), the ISP Router (203.0.113.1). Where does loss start?",
      "Click the suspicious cable and check its packet loss setting.",
    ],
    lesson: "TCP turns packet loss into delay. Users report 'slow', not 'broken'. Hop-by-hop pings find where the loss begins.",
    setup(world) {
      world.sim.setLink("l-fw-isp", { lossRate: 0.3 });
    },
    check(e) {
      return e.category === "icmp" && e.fields.event === "ping_summary" && e.fields.src === "10.0.1.10" &&
        e.fields.dst === "93.184.216.34" && Number(e.fields.sent) >= 10 && e.fields.loss_pct === 0;
    },
  },
];

export function missionInfo(m: Mission): MissionInfo {
  const { id, number, title, topic, summary, briefing, objectives, hints, lesson } = m;
  return { id, number, title, topic, summary, briefing, objectives, hints, lesson };
}
