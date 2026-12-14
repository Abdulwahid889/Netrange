"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { QUICK_COMMANDS, Terminal } from "./terminal/Terminal";
import { careerEvent } from "../career/career";
import { ATTACK_TYPES, type AttackType } from "../engine/scenarios";
import type { TelemetryEvent } from "../engine/types";
import { NetworkMap } from "./NetworkMap";
import { MitreTags } from "./shell/Mitre";
import { LogLine, TopBar } from "./panels";
import { useSim } from "./useSim";
import { Tour, TOURS } from "./shell/Tour";
import { DesktopNote } from "./shell/DesktopNote";

const SPEEDS = [
  { label: "1x", value: 1 },
  { label: "2x", value: 2 },
  { label: "5x", value: 5 },
];

const STARTER_RULES = `# Detection rules (YAML). Each rule watches the live log stream.
# Click any log line in the SIEM to see the fields you can match on.
#
# Example: alert when anything on the internet pings us.
- title: Inbound ping
  source: firewall          # log category
  match:
    event: allow
    proto: icmp
    direction: in
  severity: low

# Thresholds:  count: ">= 10"   window: 30s   group_by: src
# Distinct:    distinct: dst_port   (count unique values instead of events)
# Operators:   "> 5"  "!= x"  "contains x"  "startswith x"  "matches /re/"  "in [a, b]"
`;

type RightTab = "rules" | "alerts" | "respond" | "report";

export function Soc({ scenarioId }: { scenarioId: string }) {
  const sim = useSim({ kind: "scenario", id: scenarioId }, { speed: 1, maxLogs: 4000, startPaused: true });
  const { nodes, snap, send } = sim;
  const [started, setStarted] = useState(false);
  const [tab, setTab] = useState<RightTab>("rules");
  const [rules, setRules] = useState(STARTER_RULES);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [selected, setSelected] = useState<TelemetryEvent | null>(null);
  const [stick, setStick] = useState(true);
  const [blockIp, setBlockIp] = useState("");
  const [isolateId, setIsolateId] = useState("laptop-a");
  const [openAlert, setOpenAlert] = useState<number | null>(null);
  const [report, setReport] = useState({ type: "" as AttackType | "", attackerIp: "", hostId: "", notes: "" });
  const siemRef = useRef<HTMLDivElement>(null);
  const seenAlerts = useRef(0);
  const [unread, setUnread] = useState(0);
  const [center, setCenter] = useState<"siem" | "terminal">("siem");
  const [pending, setPending] = useState<string | null>(null);
  const onBlock = useCallback((ip: string) => send({ type: "block", ip }), [send]);
  const onIsolate = useCallback((nodeId: string) => send({ type: "isolate", nodeId }), [send]);
  const clearPending = useCallback(() => setPending(null), []);

  useEffect(() => {
    const g = sim.grade;
    if (!g || !sim.scenario) return;
    careerEvent({ type: "scenario", id: sim.scenario.id, title: sim.scenario.title, score: g.score, letter: g.letter, detected: g.detected, falsePositives: g.falsePositives });
  }, [sim.grade, sim.scenario]);

  useEffect(() => {
    if (sim.scenario && !started) send({ type: "setRules", yaml: STARTER_RULES });
  }, [sim.scenario, started, send]);

  useEffect(() => {
    const n = sim.alerts.length - seenAlerts.current;
    if (tab === "alerts") {
      seenAlerts.current = sim.alerts.length;
      setUnread(0);
    } else if (n > 0) setUnread(n);
  }, [sim.alerts.length, tab]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = sim.logs.filter((e) =>
      (cat === "all" || e.category === cat) &&
      (!q || e.message.toLowerCase().includes(q) || Object.values(e.fields).some((v) => String(v).toLowerCase().includes(q))),
    );
    return out.slice(-400);
  }, [sim.logs, query, cat]);

  useEffect(() => {
    if (stick) siemRef.current?.scrollTo({ top: siemRef.current.scrollHeight });
  }, [filtered, stick]);

  const now = snap?.now ?? 0;
  const duration = sim.scenario?.durationMs ?? 1;
  const overtime = now >= duration;
  const lanHosts = nodes.filter((n) => n.zone !== "internet" && (n.kind === "host" || n.kind === "server"));
  const categories = ["all", "firewall", "dns", "http", "tcp", "auth", "mcp", "icmp", "response"];

  return (
    <main className="soc">
      <TopBar
        title={sim.scenario ? `Defend · ${sim.scenario.title}` : "Defend"}
        tag={sim.scenario?.difficulty}
        now={now}
        playing={sim.playing}
        speed={sim.speed}
        speeds={SPEEDS}
        onPlayPause={() => send({ type: sim.playing ? "pause" : "play" })}
        onSpeed={(v) => send({ type: "speed", value: v })}
        right={<button className="primary" onClick={() => setTab("report")}>Close case</button>}
        tour="soc"
      />
      <DesktopNote what="The SOC" />
      <Tour id="soc" steps={TOURS.soc} enabled={started && !sim.grade} />
      <div className="shift-bar"><div style={{ width: `${Math.min(100, (now / duration) * 100)}%` }} className={overtime ? "over" : ""} /></div>

      <section className="soc-left">
        {snap && <NetworkMap compact nodes={nodes} links={snap.links} inFlight={snap.inFlight} linkLoad={snap.linkLoad} now={snap.now} />}
        <div className="soc-stats">
          <div><b>{sim.logs.length}</b><span>events</span></div>
          <div><b>{sim.alerts.length}</b><span>alerts</span></div>
          <div><b>{sim.rules?.count ?? 0}</b><span>rules live</span></div>
        </div>
        {overtime && !sim.grade && <p className="hint warn">Shift is over. The attack may still be running. Close the case when you're ready.</p>}
      </section>

      <section className="siem">
        <div className="center-tabs">
          <button className={center === "siem" ? "active" : ""} onClick={() => setCenter("siem")}>SIEM search</button>
          <button className={center === "terminal" ? "active" : ""} onClick={() => setCenter("terminal")}>Terminal</button>
          {center === "terminal" && (
            <select className="quick-select" value="" onChange={(e) => e.target.value && setPending(e.target.value)}>
              <option value="">Quick commands…</option>
              {QUICK_COMMANDS.map((q) => <option key={q.label} value={q.cmd}>{q.label}</option>)}
            </select>
          )}
        </div>
        {center === "terminal" && (
          <Terminal logs={sim.logs} nodes={nodes} onBlock={onBlock} onIsolate={onIsolate} pending={pending} onPendingUsed={clearPending} />
        )}
        <div className="siem-bar" hidden={center !== "siem"}>
          <input placeholder="Search logs: an IP, a username, a domain..." value={query} onChange={(e) => setQuery(e.target.value)} />
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <span className="count">{filtered.length} shown</span>
        </div>
        <div
          className="siem-log"
          hidden={center !== "siem"}
          ref={siemRef}
          onScroll={(ev) => {
            const el = ev.currentTarget;
            setStick(el.scrollHeight - el.scrollTop - el.clientHeight < 30);
          }}
        >
          {filtered.length === 0 && <div className="empty">{started ? "Waiting for events..." : "Logs will stream here once your shift starts."}</div>}
          {filtered.map((e) => (
            <LogLine key={e.id} e={e} selected={selected?.id === e.id} onClick={() => setSelected(e)} />
          ))}
        </div>
        {selected && center === "siem" && (
          <div className="event-detail">
            <div className="inspector-head">
              <span>{selected.category} event · {selected.source} · T+{(selected.t / 1000).toFixed(3)}s</span>
              <button className="ghost" onClick={() => setSelected(null)}>✕</button>
            </div>
            <div className="fields">
              {Object.entries(selected.fields).map(([k, v]) => (
                <div key={k} className="kv">
                  <span>{k}</span>
                  <code>{String(v)}</code>
                </div>
              ))}
            </div>
            <p className="hint">Use <code>source: {selected.category}</code> and any field above in a rule's <code>match</code>.</p>
          </div>
        )}
      </section>

      <aside className="panel soc-right">
        <nav className="tabs">
          {(["rules", "alerts", "respond", "report"] as RightTab[]).map((t) => (
            <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
              {t}
              {t === "alerts" && unread > 0 && <span className="badge">{unread}</span>}
            </button>
          ))}
        </nav>

        {tab === "rules" && (
          <div className="rules">
            <textarea spellCheck={false} value={rules} onChange={(e) => setRules(e.target.value)} />
            <button className="primary" onClick={() => send({ type: "setRules", yaml: rules })}>Deploy rules</button>
            {sim.rules && (
              sim.rules.ok ? (
                <p className="hint good">{sim.rules.count} rule(s) live. New events are checked as they arrive.</p>
              ) : (
                <div className="errors">
                  {sim.rules.errors.map((e, i) => <div key={i}>Rule {e.rule}: {e.message}</div>)}
                </div>
              )
            )}
          </div>
        )}

        {tab === "alerts" && (
          <div className="alerts">
            {sim.alerts.length === 0 && <p className="hint">No alerts yet. Alerts only come from rules you deploy.</p>}
            {[...sim.alerts].reverse().map((a) => (
              <div key={a.id} className={`alert ${a.severity}`} onClick={() => setOpenAlert(openAlert === a.id ? null : a.id)}>
                <div className="alert-head">
                  <span className="sev">{a.severity}</span>
                  <span className="t">T+{(a.t / 1000).toFixed(1)}s</span>
                </div>
                <div className="alert-sum">{a.summary}</div>
                {openAlert === a.id && (
                  <div className="alert-events">
                    {a.events.map((e) => <LogLine key={e.id} e={e} onClick={() => setSelected(e)} />)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "respond" && (
          <div className="respond">
            <h3>Block an IP at the firewall</h3>
            <p className="hint">Adds deny rules for traffic to and from the address. Established connections are cut.</p>
            <input className="mono" placeholder="e.g. 203.0.113.50" value={blockIp} onChange={(e) => setBlockIp(e.target.value)} />
            <button className="danger" disabled={!/^\d+\.\d+\.\d+\.\d+$/.test(blockIp.trim())} onClick={() => send({ type: "block", ip: blockIp.trim() })}>Block IP</button>

            <h3>Isolate a host</h3>
            <p className="hint">Cuts the machine off the network. Stops an infected host, but also stops its owner from working.</p>
            <select value={isolateId} onChange={(e) => setIsolateId(e.target.value)}>
              {lanHosts.map((n) => <option key={n.id} value={n.id}>{n.label} ({n.ip})</option>)}
            </select>
            <button className="danger" onClick={() => send({ type: "isolate", nodeId: isolateId })}>Isolate host</button>

            <h3>Actions taken</h3>
            {sim.logs.filter((e) => e.category === "response").map((e) => <LogLine key={e.id} e={e} />)}
          </div>
        )}

        {tab === "report" && (
          <div className="report">
            <p className="hint">Closing the case ends the shift and grades your detection, response and report.</p>
            <label>What happened?
              <select value={report.type} onChange={(e) => setReport({ ...report, type: e.target.value as AttackType })}>
                <option value="">Select attack type</option>
                {ATTACK_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </label>
            <label>Attacker IP<input className="mono" value={report.attackerIp} onChange={(e) => setReport({ ...report, attackerIp: e.target.value })} /></label>
            <label>Most affected host
              <select value={report.hostId} onChange={(e) => setReport({ ...report, hostId: e.target.value })}>
                <option value="">Select host</option>
                {lanHosts.map((n) => <option key={n.id} value={n.id}>{n.label} ({n.ip})</option>)}
              </select>
            </label>
            <label>Notes<textarea className="notes" value={report.notes} onChange={(e) => setReport({ ...report, notes: e.target.value })} placeholder="Timeline, evidence, what you'd do next..." /></label>
            <button className="primary" onClick={() => send({ type: "report", report })}>Submit report</button>
          </div>
        )}
      </aside>

      {!started && sim.scenario && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="kicker">Incident briefing · {sim.scenario.difficulty}</div>
            <h2>{sim.scenario.title}</h2>
            <p>{sim.scenario.briefing}</p>
            <ul className="howto">
              <li>New: switch the center panel to <b>Terminal</b> to grep the raw log files.</li>
              <li>Logs from the firewall, DNS, web server, SSH and the AI agent's MCP gateway stream into the SIEM.</li>
              <li>Write detection rules. Only your rules raise alerts, and noisy rules cost points.</li>
              <li>Contain the threat, then close the case with a report.</li>
            </ul>
            <button className="primary big" onClick={() => {
              setStarted(true);
              send({ type: "play" });
            }}>Start shift</button>
          </div>
        </div>
      )}

      {sim.grade && (
        <div className="modal-backdrop">
          <div className="modal grade">
            <div className={`letter l-${sim.grade.letter}`}>{sim.grade.letter}</div>
            <div className="score">{sim.grade.score} / 100</div>
            {sim.grade.lines.map((l) => (
              <div key={l.label} className="grade-line">
                <div><b>{l.label}</b><span>{l.detail}</span></div>
                <code>{l.points}/{l.max}</code>
              </div>
            ))}
            <div className="truth">
              <b>What really happened:</b> {sim.grade.truth.typeLabel} from <code>{sim.grade.truth.attackerIp}</code>, affecting {sim.grade.truth.hostLabel}.
              {sim.scenario && <><div className="truth-k">MITRE techniques</div><MitreTags techniques={sim.scenario.mitre} /></>}
            </div>
            <div className="row-btns">
              <button className="primary" onClick={() => window.location.reload()}>Replay scenario</button>
              <Link className="btn" href="/defend">All scenarios</Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
