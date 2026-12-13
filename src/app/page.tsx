import Link from "next/link";
import { LiveHero } from "../components/LiveHero";
import { SiteFooter, SiteNav } from "../components/SiteNav";
import { CHALLENGES } from "../engine/challenges";
import { TRACKS } from "../curriculum/tracks";
import { SCENARIOS } from "../engine/scenarios";

const PROTOCOLS = [
  { name: "ICMP", what: "ping, TTL, time-exceeded, traceroute" },
  { name: "TCP", what: "handshake, seq/ack, retransmits, RST, FIN" },
  { name: "UDP + DNS", what: "resolver, cache, A records, forwarding" },
  { name: "HTTP", what: "requests, responses, status codes, uploads" },
  { name: "SSH", what: "password auth, success and failure logs" },
  { name: "MCP", what: "JSON-RPC tools, an AI agent, a gateway log" },
  { name: "Firewall", what: "stateful, ordered rules, flow accounting" },
  { name: "Detection", what: "YAML rules, thresholds, windows, distinct" },
];

const ENGINE = [
  { title: "Discrete-event engine", body: "Time jumps from event to event in a priority queue. A packet arriving or a timer firing schedules new events. The same approach real network simulators use." },
  { title: "Real delays, real queues", body: "Every hop costs serialization delay plus propagation latency. Slow links queue packets, so a big upload really does make your ping worse." },
  { title: "Seeded and deterministic", body: "Packet loss and attacker timing come from a seeded random generator. Same seed, same run, every time. That makes grading fair and bugs reproducible." },
  { title: "Logs come from the simulation", body: "Nothing is pre-written. The firewall, DNS server, web server and MCP gateway emit structured events as packets pass through them." },
];

export default function Home() {
  return (
    <div className="site">
      <SiteNav />

      <section className="hero">
        <div className="hero-copy">
          <div className="kicker">Network + SOC training simulator</div>
          <h1>
            A living network in your browser.
            <span className="accent"> Learn how it works, then defend it.</span>
          </h1>
          <p>
            NetRange simulates a small company network packet by packet: laptops, a firewall, DNS, a web server and an AI agent
            talking to MCP servers. Break it and fix it in Learn mode. Then sit in the SOC while a real attack runs through it.
          </p>
          <div className="row-btns">
            <Link href="/lesson/what-is-a-network" className="btn primary">Start learning</Link>
            <Link href="/defend" className="btn">Enter the SOC</Link>
            <Link href="/sandbox" className="btn ghost">Open sandbox</Link>
          </div>
          <div className="hero-note">No sign-up. Runs entirely in your browser.</div>
        </div>
        <LiveHero />
      </section>

      <section className="band">
        <div className="section-head">
          <h2>Learn it. Defend it. Code it.</h2>
          <p>You can't detect DNS tunneling if you don't understand DNS. The course teaches the protocols from scratch. Defend mode and the Code Lab make you use them.</p>
        </div>
        <div className="mode-grid">
          <Link href="/learn" className="mode-card learn">
            <div className="kicker">Learn</div>
            <h3>A real course, from zero</h3>
            <p>Plain-language lessons with diagrams, a live lab inside every lesson that checks your work, and a quiz to lock it in. Then troubleshooting missions with no hand-holding.</p>
            <ul>
              {TRACKS[0].lessons.map((l) => <li key={l.id}><span>{String(l.number).padStart(2, "0")}</span> {l.title} <em>{l.summary}</em></li>)}
            </ul>
            <span className="go">Start Track 1: Networking Foundations →</span>
          </Link>
          <Link href="/defend" className="mode-card defend">
            <div className="kicker">Defend</div>
            <h3>Catch what's hiding</h3>
            <p>An attack runs inside normal office traffic. Search the SIEM, write detection rules, block or isolate, then close the case. Graded on speed, accuracy and false positives.</p>
            <ul>
              {SCENARIOS.map((s) => <li key={s.id}><span className={`diff ${s.difficulty.toLowerCase()}`}>{s.difficulty}</span> {s.title} <em>{s.summary}</em></li>)}
            </ul>
            <span className="go">Pick a scenario →</span>
          </Link>
        </div>
      </section>

      <section className="band">
        <div className="code-band">
          <div>
            <div className="kicker">Code Lab</div>
            <h2>Then write the tools yourself.</h2>
            <p>A VS Code-style editor with autocomplete. Your JavaScript runs on a machine inside the network and drives it through the <code>net</code> API. Build a port scanner, map the firewall from the attacker's side, or write an auto-responder that blocks a brute-force attack on its own.</p>
            <ul className="code-list">
              {CHALLENGES.map((c) => <li key={c.id}><span>{String(c.number).padStart(2, "0")}</span> {c.title} <em>{c.topic}</em></li>)}
            </ul>
            <Link href="/code" className="btn primary">Open the Code Lab</Link>
          </div>
          <pre className="code-sample">{`// auto-responder.js
const fails = {};
net.on("auth", (e) => {
  if (e.fields.result !== "failure") return;
  const ip = e.fields.src;
  fails[ip] = (fails[ip] ?? [])
    .filter((t) => t > e.t - 30_000)
    .concat(e.t);
  if (fails[ip].length >= 5) net.block(ip);
});
await net.sleep(120_000);`}</pre>
        </div>
      </section>

      <section className="band">
        <div className="section-head">
          <h2>What's inside the box</h2>
          <p>Every protocol below is implemented in the engine, not drawn on top of it.</p>
        </div>
        <div className="proto-grid">
          {PROTOCOLS.map((p) => (
            <div key={p.name} className="proto">
              <b>{p.name}</b>
              <span>{p.what}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="band" id="engine">
        <div className="section-head">
          <h2>Every log line is real.</h2>
          <p>Most security training replays pre-written logs. NetRange generates them: the attack is just more packets in the same simulation.</p>
        </div>
        <div className="engine-grid">
          {ENGINE.map((e) => (
            <div key={e.title} className="engine-card">
              <h3>{e.title}</h3>
              <p>{e.body}</p>
            </div>
          ))}
        </div>
        <pre className="code-sample">{`- title: DNS tunneling
  source: dns
  match:
    qlen: "> 60"
  count: ">= 10"
  window: 30s
  group_by: client
  severity: high`}</pre>
        <p className="center hint">A detection rule you might write in Defend mode. It runs against the live event stream.</p>
      </section>

      <section className="band cta">
        <h2>Curious how the internet actually works?</h2>
        <p>Start with one ping. End up hunting an attacker.</p>
        <div className="row-btns center">
          <Link href="/lesson/what-is-a-network" className="btn primary">Start learning</Link>
          <Link href="/sandbox" className="btn">Open sandbox</Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
