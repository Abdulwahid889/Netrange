"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { careerEvent } from "../../career/career";
import type { LabSpec } from "../../curriculum/types";
import { NetworkMap } from "../NetworkMap";
import { Console, PacketInspector } from "../panels";
import { useSim } from "../useSim";
import { Inline } from "./Prose";
import { Tour, TourButton, TOURS } from "../shell/Tour";

const SPEEDS = [
  { label: "100x slow", value: 0.01 },
  { label: "50x", value: 0.02 },
  { label: "10x", value: 0.1 },
  { label: "Real", value: 1 },
];

export function LessonLab({ lessonId, lab, onDone }: { lessonId: string; lab: LabSpec; onDone: () => void }) {
  const sim = useSim({ kind: "lesson", id: lessonId }, { speed: lab.speed, maxLogs: 300 });
  const { nodes, snap, send } = sim;
  const [from, setFrom] = useState(lab.from ?? "laptop-a");
  const [to, setTo] = useState(lab.to ?? "");
  const [count, setCount] = useState(4);
  const [ttl, setTtl] = useState(64);
  const [url, setUrl] = useState(lab.url ?? "http://intranet.corp/");
  const [portIp, setPortIp] = useState("172.16.0.20");
  const [port, setPort] = useState(80);
  const [linkId, setLinkId] = useState<string | null>(null);
  const [openHint, setOpenHint] = useState<number | null>(null);
  const reported = useRef(false);

  const done = lab.steps.map((_, i) => !!sim.lessonDone[i]);
  const allDone = done.every(Boolean);
  const current = done.findIndex((d) => !d);

  useEffect(() => {
    if (allDone && !reported.current) {
      reported.current = true;
      onDone();
    }
  }, [allDone, onDone]);

  const fromChoices = lab.fromChoices ?? ["laptop-a", "laptop-b", "agent"];
  const link = useMemo(() => snap?.links.find((l) => l.id === linkId) ?? null, [snap, linkId]);
  const name = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  const has = (t: LabSpec["tools"][number]) => lab.tools.includes(t);

  return (
    <div className="lesson-lab">
      <Tour id="lesson" steps={TOURS.lesson} />
      <div className="lab-head">
        <span className="lab-title"><span className={`dot ${sim.playing ? "live" : ""}`} /> Live lab</span>
        <span className="clock">T+{((snap?.now ?? 0) / 1000).toFixed(3)}s</span>
        <div className="controls">
          <button onClick={() => send({ type: sim.playing ? "pause" : "play" })}>{sim.playing ? "Pause" : "Play"}</button>
          {SPEEDS.map((s) => (
            <button key={s.value} className={sim.speed === s.value ? "active" : ""} onClick={() => send({ type: "speed", value: s.value })}>{s.label}</button>
          ))}
          <button className="ghost" onClick={() => { reported.current = false; sim.restart(); }} title="Start the lab over">Reset lab</button>
          <TourButton id="lesson" />
        </div>
      </div>

      <div className="lab-map">
        {snap && (
          <NetworkMap
            nodes={nodes}
            links={snap.links}
            inFlight={snap.inFlight}
            linkLoad={snap.linkLoad}
            now={snap.now}
            selectedLink={linkId}
            selectedNode={from}
            inspectedPacket={sim.inspected?.packetId ?? null}
            onSelectLink={has("cable") ? setLinkId : undefined}
            onSelectNode={(id) => {
              const n = nodes.find((x) => x.id === id);
              if (!n) return;
              if (fromChoices.includes(id)) setFrom(id);
              else {
                setTo(n.ip);
                setPortIp(n.ip);
              }
            }}
            onSelectPacket={(id) => {
              send({ type: "inspect", packetId: id });
              careerEvent({ type: "stat", name: "inspected" });
            }}
          />
        )}
        {sim.inspected && <PacketInspector data={sim.inspected} nodes={nodes} onClose={sim.clearInspect} />}
      </div>

      <div className="lab-body">
        <p className="lab-intro"><Inline text={lab.intro} /></p>
        <ol className="lab-steps">
          {lab.steps.map((s, i) => (
            <li key={i} className={done[i] ? "done" : i === current ? "current" : ""}>
              <span className="tick">{done[i] ? "✓" : i + 1}</span>
              <div>
                <Inline text={s.text} />
                {!done[i] && (
                  openHint === i
                    ? <div className="step-hint"><Inline text={s.hint} /></div>
                    : <button className="ghost hint-btn" onClick={() => setOpenHint(i)}>Hint</button>
                )}
              </div>
            </li>
          ))}
        </ol>
        {allDone && <div className="lab-complete">Lab complete. Now take the quiz in the lesson.</div>}

        <div className="lab-tools">
          <label className="inline">
            From
            <select value={from} onChange={(e) => setFrom(e.target.value)}>
              {fromChoices.map((id) => <option key={id} value={id}>{name(id)}</option>)}
            </select>
          </label>

          {has("ping") && (
            <div className="tool-row">
              <b>Ping to</b>
              <input className="mono" list="lab-ips" value={to} placeholder="IP address" onChange={(e) => setTo(e.target.value)} />
              <label className="inline small">Count<input type="number" min={1} max={20} value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
              <label className="inline small">TTL<input type="number" min={1} max={64} value={ttl} onChange={(e) => setTtl(Number(e.target.value))} /></label>
              <button className="primary" disabled={!/^\d+\.\d+\.\d+\.\d+$/.test(to.trim())} onClick={() => {
                send({ type: "ping", from, dstIp: to.trim(), opts: { count, ttl } });
                careerEvent({ type: "stat", name: "pings" });
              }}>Send ping</button>
            </div>
          )}

          {has("browse") && (
            <div className="tool-row">
              <b>Browse</b>
              <input className="mono" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send({ type: "browse", from, url })} />
              <button className="primary" onClick={() => send({ type: "browse", from, url })}>Load page</button>
            </div>
          )}

          {has("port") && (
            <div className="tool-row">
              <b>Port check</b>
              <input className="mono" list="lab-ips" value={portIp} onChange={(e) => setPortIp(e.target.value)} />
              <label className="inline small">Port<input type="number" min={1} max={65535} value={port} onChange={(e) => setPort(Number(e.target.value))} /></label>
              <button className="primary" onClick={() => send({ type: "portTest", from, ip: portIp.trim(), port })}>Check port</button>
            </div>
          )}

          {has("cable") && (
            <div className="cable-box">
              {!link ? (
                <span className="hint">Click a cable on the map to change its latency, loss, or cut it.</span>
              ) : (
                <>
                  <b>{name(link.a)} ↔ {name(link.b)}</b>
                  <label className="inline">Latency <code>{link.latencyMs} ms</code>
                    <input type="range" min={0} max={300} value={link.latencyMs} onChange={(e) => send({ type: "setLink", id: link.id, patch: { latencyMs: Number(e.target.value) } })} />
                  </label>
                  <label className="inline">Loss <code>{Math.round(link.lossRate * 100)}%</code>
                    <input type="range" min={0} max={100} value={Math.round(link.lossRate * 100)} onChange={(e) => send({ type: "setLink", id: link.id, patch: { lossRate: Number(e.target.value) / 100 } })} />
                  </label>
                  <button className={link.up ? "danger" : "primary"} onClick={() => {
                    send({ type: "setLink", id: link.id, patch: { up: !link.up } });
                    if (link.up) careerEvent({ type: "stat", name: "cablesCut" });
                  }}>
                    {link.up ? "Cut cable" : "Reconnect cable"}
                  </button>
                </>
              )}
            </div>
          )}
          <datalist id="lab-ips">
            {nodes.map((n) => <option key={n.id} value={n.ip}>{n.label}</option>)}
          </datalist>
        </div>
      </div>

      <Console logs={sim.logs} empty="What your actions do on the network shows up here, line by line." />
    </div>
  );
}
