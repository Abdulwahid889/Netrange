"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { careerEvent } from "../career/career";
import type { Mode } from "../engine/session";
import { Legend, NetworkMap } from "./NetworkMap";
import { Console, DnsEditor, FirewallEditor, PacketInspector, TopBar } from "./panels";
import { useSim } from "./useSim";
import { Tour, TOURS } from "./shell/Tour";

const SPEEDS = [
  { label: "100x slow", value: 0.01 },
  { label: "50x slow", value: 0.02 },
  { label: "10x slow", value: 0.1 },
  { label: "Real time", value: 1 },
];

type Tab = "mission" | "tools" | "firewall" | "dns" | "cable";

export function Lab({ mode, nextMission }: { mode: Mode; nextMission?: { id: string; title: string } | null }) {
  const sim = useSim(mode, { speed: 0.02, maxLogs: 600 });
  const { nodes, snap, config, send } = sim;
  const [tab, setTab] = useState<Tab>(mode.kind === "mission" ? "mission" : "tools");
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [from, setFrom] = useState("laptop-a");
  const [to, setTo] = useState("93.184.216.34");
  const [count, setCount] = useState(4);
  const [ttl, setTtl] = useState(64);
  const [url, setUrl] = useState("http://news.example/");
  const [hintsShown, setHintsShown] = useState(0);

  const link = useMemo(() => snap?.links.find((l) => l.id === selectedLink) ?? null, [snap, selectedLink]);

  useEffect(() => {
    if (sim.missionComplete && sim.mission) careerEvent({ type: "mission", id: sim.mission.id, title: sim.mission.title });
  }, [sim.missionComplete, sim.mission]);
  const name = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  const sources = nodes.filter((n) => n.kind === "host" || n.kind === "server");

  return (
    <main className="lab">
      <TopBar
        title={sim.mission ? `Learn · ${sim.mission.number}. ${sim.mission.title}` : "Sandbox"}
        tag={sim.mission?.topic ?? "free play"}
        now={snap?.now ?? 0}
        playing={sim.playing}
        speed={sim.speed}
        speeds={SPEEDS}
        onPlayPause={() => send({ type: sim.playing ? "pause" : "play" })}
        onSpeed={(v) => send({ type: "speed", value: v })}
        tour="sandbox"
      />
      <Tour id="sandbox" steps={TOURS.sandbox} />

      <section className="stage">
        {snap && (
          <NetworkMap
            nodes={nodes}
            links={snap.links}
            inFlight={snap.inFlight}
            linkLoad={snap.linkLoad}
            now={snap.now}
            selectedLink={selectedLink}
            selectedNode={from}
            inspectedPacket={sim.inspected?.packetId ?? null}
            onSelectLink={(id) => {
              setSelectedLink(id);
              setTab("cable");
            }}
            onSelectNode={(id) => {
              const n = nodes.find((x) => x.id === id);
              if (n && (n.kind === "host" || n.kind === "server")) setFrom(id);
              else if (n) setTo(n.ip);
            }}
            onSelectPacket={(id) => {
              send({ type: "inspect", packetId: id });
              careerEvent({ type: "stat", name: "inspected" });
            }}
          />
        )}
        <Legend />
        {sim.inspected && <PacketInspector data={sim.inspected} nodes={nodes} onClose={sim.clearInspect} />}
        {sim.missionComplete && sim.mission && (
          <div className="success-card">
            <div className="success-title">Mission complete</div>
            <p>{sim.mission.lesson}</p>
            <div className="row-btns">
              {nextMission ? (
                <Link className="btn primary" href={`/learn/${nextMission.id}`}>Next: {nextMission.title} →</Link>
              ) : (
                <Link className="btn primary" href="/defend">You're ready. Enter the SOC →</Link>
              )}
              <Link className="btn" href="/learn">All missions</Link>
            </div>
          </div>
        )}
      </section>

      <aside className="panel">
        <nav className="tabs">
          {(["mission", "tools", "firewall", "dns", "cable"] as Tab[])
            .filter((t) => t !== "mission" || sim.mission)
            .map((t) => (
              <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
                {t === "dns" ? "DNS" : t}
              </button>
            ))}
        </nav>

        {tab === "mission" && sim.mission && (
          <div className="mission">
            <p className="brief">{sim.mission.briefing}</p>
            <h3>Objectives</h3>
            <ul className="objectives">
              {sim.mission.objectives.map((o) => (
                <li key={o} className={sim.missionComplete ? "done" : ""}>{o}</li>
              ))}
            </ul>
            <h3>Hints</h3>
            {sim.mission.hints.slice(0, hintsShown).map((h, i) => (
              <p key={i} className="hint-box">{h}</p>
            ))}
            {hintsShown < sim.mission.hints.length && (
              <button onClick={() => setHintsShown(hintsShown + 1)}>Show hint {hintsShown + 1} of {sim.mission.hints.length}</button>
            )}
            <button className="primary" onClick={() => setTab("tools")}>Open tools →</button>
          </div>
        )}

        {tab === "tools" && (
          <div className="tools">
            <label>
              From
              <select value={from} onChange={(e) => setFrom(e.target.value)}>
                {sources.map((n) => <option key={n.id} value={n.id}>{n.label} ({n.ip})</option>)}
              </select>
            </label>
            <h3>Ping</h3>
            <label>
              To
              <select value={to} onChange={(e) => setTo(e.target.value)}>
                {nodes.map((n) => <option key={n.id} value={n.ip}>{n.label} ({n.ip})</option>)}
              </select>
            </label>
            <div className="grid2">
              <label>Count<input type="number" min={1} max={30} value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
              <label>TTL<input type="number" min={1} max={64} value={ttl} onChange={(e) => setTtl(Number(e.target.value))} /></label>
            </div>
            <button className="primary" onClick={() => {
              send({ type: "ping", from, dstIp: to, opts: { count, ttl } });
              careerEvent({ type: "stat", name: "pings" });
            }}>Send ping</button>

            <h3>Browse</h3>
            <input className="mono" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send({ type: "browse", from, url })} />
            <div className="quick">
              {["http://intranet.corp/", "http://news.example/", "http://172.16.0.20/"].map((u) => (
                <button key={u} className="ghost" onClick={() => setUrl(u)}>{u.replace("http://", "")}</button>
              ))}
            </div>
            <button className="primary" onClick={() => send({ type: "browse", from, url })}>Load page</button>
            <p className="hint">A page load is DNS lookup, TCP handshake, HTTP request and response, then teardown. Slow it down and click any packet to open it.</p>

            {mode.kind === "sandbox" && config && (
              <>
                <h3>Background traffic</h3>
                <button onClick={() => send({ type: "background", on: !config.background })}>
                  {config.background ? "Stop office traffic" : "Start office traffic"}
                </button>
              </>
            )}
          </div>
        )}

        {tab === "firewall" && config && <FirewallEditor rules={config.firewall} onApply={(rules) => send({ type: "setFirewall", rules })} />}

        {tab === "dns" && config && <DnsEditor records={config.dns} onApply={(records) => send({ type: "setDns", records })} />}

        {tab === "cable" && (
          <div className="cable">
            {!link && <p className="hint">Click any cable on the map to inspect it.</p>}
            {link && (
              <>
                <div className="link-title">{name(link.a)} ↔ {name(link.b)}</div>
                <label>Latency <b>{link.latencyMs} ms</b>
                  <input type="range" min={0} max={300} value={link.latencyMs} onChange={(e) => send({ type: "setLink", id: link.id, patch: { latencyMs: Number(e.target.value) } })} />
                </label>
                <label>Packet loss <b>{Math.round(link.lossRate * 100)}%</b>
                  <input type="range" min={0} max={100} value={Math.round(link.lossRate * 100)} onChange={(e) => send({ type: "setLink", id: link.id, patch: { lossRate: Number(e.target.value) / 100 } })} />
                </label>
                <label>Bandwidth <b>{link.bandwidthMbps} Mbps</b>
                  <input type="range" min={0} max={4} step={1} value={Math.round(Math.log10(link.bandwidthMbps)) + 1}
                    onChange={(e) => send({ type: "setLink", id: link.id, patch: { bandwidthMbps: 10 ** (Number(e.target.value) - 1) } })} />
                </label>
                <div className="hint">Load: {(((snap?.linkLoad[link.id] ?? 0) * 8) / 1e6).toFixed(2)} Mbps over the last simulated second</div>
                <button className={link.up ? "danger" : "primary"} onClick={() => {
                  send({ type: "setLink", id: link.id, patch: { up: !link.up } });
                  if (link.up) careerEvent({ type: "stat", name: "cablesCut" });
                }}>
                  {link.up ? "Cut this cable" : "Reconnect cable"}
                </button>
              </>
            )}
          </div>
        )}
      </aside>

      <Console logs={sim.logs} empty="Telemetry from every machine streams here. Send a ping or load a page to start." />
    </main>
  );
}
