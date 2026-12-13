"use client";

import { useCallback, useState } from "react";
import { SCENARIOS } from "../../engine/scenarios";
import { NetworkMap } from "../NetworkMap";
import { TopBar } from "../panels";
import { useSim } from "../useSim";
import { Tour, TOURS } from "../shell/Tour";
import { QUICK_COMMANDS, Terminal } from "./Terminal";

const SPEEDS = [
  { label: "1x", value: 1 },
  { label: "2x", value: 2 },
  { label: "5x", value: 5 },
];

/** Free-play terminal: a busy office network, and you can hide an attack in it. */
export function TerminalPractice() {
  const sim = useSim({ kind: "sandbox" }, { speed: 1, background: true, maxLogs: 5000 });
  const { nodes, snap, send } = sim;
  const [pending, setPending] = useState<string | null>(null);
  const [attack, setAttack] = useState<{ id: string; at: number } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const onBlock = useCallback((ip: string) => send({ type: "block", ip }), [send]);
  const onIsolate = useCallback((nodeId: string) => send({ type: "isolate", nodeId }), [send]);
  const clearPending = useCallback(() => setPending(null), []);

  const counts = (() => {
    const c: Record<string, number> = {};
    for (const e of sim.logs) c[e.category] = (c[e.category] ?? 0) + 1;
    return c;
  })();
  const hidden = attack ? SCENARIOS.find((s) => s.id === attack.id) : null;

  return (
    <main className="term-page">
      <TopBar
        title="Terminal"
        tag="live logs"
        now={snap?.now ?? 0}
        playing={sim.playing}
        speed={sim.speed}
        speeds={SPEEDS}
        onPlayPause={() => send({ type: sim.playing ? "pause" : "play" })}
        onSpeed={(v) => send({ type: "speed", value: v })}
        tour="terminal"
      />
      <Tour id="terminal" steps={TOURS.terminal} />
      <section className="term-main">
        <Terminal logs={sim.logs} nodes={nodes} onBlock={onBlock} onIsolate={onIsolate} pending={pending} onPendingUsed={clearPending} />
      </section>
      <aside className="panel term-side">
        <div className="term-map">
          {snap && <NetworkMap compact nodes={nodes} links={snap.links} inFlight={snap.inFlight} linkLoad={snap.linkLoad} now={snap.now} />}
        </div>

        <h3>Hunt practice</h3>
        {!attack ? (
          <>
            <p className="hint">The office is running normal traffic. Hide a random attack in it, then find it using only the terminal.</p>
            <button className="primary" onClick={() => {
              const pick = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)];
              send({ type: "launchAttack", id: pick.id });
              setAttack({ id: pick.id, at: snap?.now ?? 0 });
              setRevealed(false);
            }}>Hide a random attack</button>
          </>
        ) : (
          <div className="hunt-box">
            <p className="hint">Something malicious starts about 8 seconds after T+{(attack.at / 1000).toFixed(0)}s. What is it, and who's behind it?</p>
            {revealed && hidden ? (
              <p className="hint good">It was <b>{hidden.title}</b>: {hidden.summary}</p>
            ) : (
              <button onClick={() => setRevealed(true)}>Reveal the answer</button>
            )}
            <button className="ghost" onClick={() => { sim.restart(); setAttack(null); }}>Reset network</button>
          </div>
        )}

        <h3>Quick commands</h3>
        <div className="quick-list">
          {QUICK_COMMANDS.map((q) => (
            <button key={q.label} className="quick-cmd" onClick={() => setPending(q.cmd)} title={q.cmd}>
              <span>{q.label}</span>
              <code>{q.cmd}</code>
            </button>
          ))}
        </div>

        <h3>Live log volume</h3>
        <div className="vol-grid">
          {["auth", "firewall", "dns", "http", "tcp", "mcp"].map((c) => (
            <div key={c}><b>{counts[c] ?? 0}</b><span>{c}</span></div>
          ))}
        </div>
      </aside>
    </main>
  );
}
