# NetRange

**A living company network in your browser. Learn how it works, then defend it.**

NetRange is a network and SOC training simulator. A discrete-event engine simulates a small company
network packet by packet. Every log line, alert and attack is produced by the simulation itself. Nothing is pre-scripted.

<!-- Put a GIF of the app here. It is the first thing recruiters see. -->

## The app

NetRange runs as one app with a sidebar (Dashboard, Course, Missions, Glossary, SOC Scenarios, Terminal,
Code Lab, Sandbox) and a career system: XP, 10 levels from Trainee to Network Defender, and 17 achievements
earned across every section. Progress lives in the browser. Every workspace has a first-visit guided tour
(replay it with the ? button).

**Live log terminal.** A Unix-style shell (`cat`, `head`, `tail`, `grep -i -v -c -o`, `wc`, `sort -n -r -u -t -k`,
`uniq -c`, `cut`, `awk '{print $N}'`, pipes, history, tab completion) over log files generated live from the
engine's telemetry: `/var/log/auth.log` (sshd format), `/var/log/firewall.log`, `/var/log/dns/query.log`,
`/var/log/nginx/access.log` (combined format), `/var/log/mcp/gateway.log` (JSON lines), `/var/log/tcp.log`
and `/var/log/syslog`. Plus SOC commands: `intel IP`, `block IP`, `isolate HOST`. Available inside every SOC
scenario and on /terminal, where you can hide a random attack in live traffic and hunt for it.

**MITRE ATT&CK mapping.** Each SOC scenario is tagged with ATT&CK techniques (and MITRE ATLAS for the AI-agent
attack), revealed after you close the case so they don't give the answer away.

## Ways to use it

| Mode | What you do |
|---|---|
| **Course** | Track 1, Networking Foundations: 7 lessons for total beginners (networks, IP addresses, packets and layers, latency, routing and TTL, ports, a full page load). Every lesson has plain-language explanations with diagrams, a live lab inside the lesson whose steps are checked by the engine, a quiz with explanations, key takeaways, and a glossary. Progress is saved in the browser. Tracks 2 to 5 are planned. |
| **Missions** | 4 troubleshooting missions. Each one breaks something real (a firewall rule, a DNS record, a lossy cable). You find it with ping, a browser and a packet inspector, then fix the real config. |
| **Defend** | 5 SOC scenarios. A real attack runs hidden inside normal office traffic. You search the SIEM, write YAML detection rules, block or isolate, and close the case with a report. Graded on detection speed, containment, accuracy and false positives. |
| **Code Lab** | A VS Code-style editor (Monaco, with autocomplete). Your JavaScript runs on a machine inside the network through the `net` API. 4 graded challenges (ping, port scanner, outside-in firewall mapping, an auto-responder that blocks a brute-force attack) plus a free scratchpad. |
| **Sandbox** | The whole network, free play. Change latency, loss, bandwidth, firewall rules and DNS live. |

Defend scenarios: port scan, SSH brute force, DNS tunneling, data exfiltration, and MCP tool poisoning
(an AI agent hijacked through instructions hidden in a tool description).

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # 82 tests: engine, rules, every scenario, mission, code challenge and lesson lab end to end, plus content checks
npm run build    # production build
```

## Deploy to Vercel (free)

1. Push this folder to a new GitHub repository.
2. Go to vercel.com, sign in with GitHub, click **Add New... > Project**, and import the repository.
3. Leave every setting on its default (Vercel detects Next.js) and click **Deploy**.
4. You get a URL like `netrange.vercel.app`. Rename it under Project Settings > Domains if the name is free.

## Architecture

```
src/engine/            (pure TypeScript, zero UI code, unit tested in Node)
  eventQueue.ts        min-heap of future events, ordered by time then insertion
  rng.ts               seeded RNG: same seed, same run
  simulation.ts        clock, routing, links, serialization + propagation delay,
                       stateful firewall with flow accounting, ICMP, telemetry
  tcp.ts               handshake, seq/ack, MSS segmentation, retransmit timers with
                       backoff, out-of-order buffering, RST, FIN
  apps.ts              DNS server/forwarder/resolver, HTTP server/client, SSH, MCP (JSON-RPC over HTTP)
  world.ts             the company network, its services, an AI agent with an MCP gateway,
                       and background office traffic
  missions.ts          Learn mode: setup + success check against live telemetry
  scenarios.ts         Defend mode: attack scripts and grading
  rules.ts             YAML detection language: conditions, thresholds, windows, distinct, group_by
  scripting.ts         Code Lab: the net API, script compiler, editor type definitions
  challenges.ts        Code Lab challenges and their checks
  session.ts           one playthrough (world + mode + rule engine + script runner)
  sim.worker.ts        runs a session in a Web Worker and streams snapshots to the UI
  lessons.ts           course labs: when each lab step counts as done (from real telemetry and actions)
src/curriculum/        course content: tracks, lessons, quizzes, glossary (plain data)
src/components/        React UI: network map, packet inspector, editors, SIEM, rule editor, course pages
src/app/               Next.js routes: /, /learn, /lesson/[id], /glossary, /learn/[id], /defend, /defend/[id], /code, /code/[id], /sandbox

### Adding a lesson

1. Write the content in `src/curriculum/` (sections, lab steps, quiz, takeaways, terms).
2. Add the lab's checks to `src/engine/lessons.ts`, one function per step.
3. Add a playthrough to `tests/lessons.test.ts`. `npm test` also checks that every glossary link, diagram and quiz answer is valid.
```

Key ideas:

- **Discrete-event simulation.** Time jumps to the next event. Handling an event (a packet arriving,
  a timer firing) schedules new ones. Same approach as ns-3.
- **Real delays.** Each hop costs `size * 8 / bandwidth` of serialization plus propagation latency.
  Each direction of a link is a FIFO, so a 2 MB upload really does make your ping worse.
- **Stateful firewall.** Ordered rules, first match wins, replies to allowed flows pass, and every
  finished connection produces a `flow_end` log with bytes in and out.
- **Honest grading.** Attack traffic carries a hidden tag that players and rules can't see. An alert
  counts as a detection only if it fired on tagged events; anything else is a false positive.
- **Engine and UI are separate.** The engine runs in a Web Worker and is tested directly in Node.

## Code Lab API

Scripts are the body of an async function, so top-level `await` and `return` work. Every call runs in simulated time.

```js
const r = await net.ping("93.184.216.34", { count: 5 });     // { sent, received, lossPct, avgMs, rtts }
const state = await net.scan("172.16.0.20", 22);              // "open" | "closed" | "filtered"
const ip = await net.resolve("intranet.corp");                // "172.16.0.20"
const res = await net.http("http://news.example/");           // { status, bytes, ms }
const ok = await net.ssh("172.16.0.20", "admin", "guess");    // true | false | null
const off = net.on("auth", (e) => print(e.fields.src));       // live telemetry
net.block("185.220.101.66"); net.isolate("laptop-a");          // incident response
await net.sleep(1000);                                        // one simulated second
```

A watchdog shuts the simulation down if a script loops forever without awaiting, and tells the player why.
Monaco is served from `public/monaco` (copied there by `npm install`), not from a CDN.

## Detection rule language

```yaml
- title: DNS tunneling
  source: dns              # telemetry category
  match:
    qlen: "> 60"           # every condition must hold
  count: ">= 10"           # optional threshold...
  window: 30s              # ...over a sliding window
  group_by: client         # counted separately per client
  severity: high
```

Operators: plain value, `> n`, `>= n`, `< n`, `<= n`, `!= x`, `contains x`, `startswith x`,
`endswith x`, `matches /regex/`, `in [a, b]`. Use `distinct: field` to count unique values (port scans).

## Known simplifications

One IP per node, hop-count routing, no TCP congestion control or flow-control window, loss drawn
per link crossing, and the AI agent's "model" is a small policy rather than a real LLM.
