"use client";

import Link from "next/link";
import { memo, useEffect, useRef, useState } from "react";
import type { InFlight, Layer, NetNode, TelemetryEvent, FirewallRule } from "../engine/types";
import { PACKET_COLORS } from "./NetworkMap";
import { TourButton } from "./shell/Tour";

// ------------------------------------------------------------------ top bar

export function TopBar(props: {
  title: string;
  tag?: string;
  now: number;
  playing: boolean;
  speed: number;
  speeds: Array<{ label: string; value: number }>;
  onPlayPause: () => void;
  onSpeed: (v: number) => void;
  right?: React.ReactNode;
  tour?: string;
}) {
  return (
    <header className="topbar">
      <div className="crumb">
        {props.title}
        {props.tag && <span className="tag">{props.tag}</span>}
      </div>
      <div className="clock">
        <span className={`dot ${props.playing ? "live" : ""}`} />
        T+{(props.now / 1000).toFixed(props.speed < 0.5 ? 3 : 1)}s
      </div>
      <div className="controls">
        <button onClick={props.onPlayPause}>{props.playing ? "Pause" : "Play"}</button>
        {props.speeds.map((s) => (
          <button key={s.value} className={props.speed === s.value ? "active" : ""} onClick={() => props.onSpeed(s.value)}>
            {s.label}
          </button>
        ))}
        {props.right}
        {props.tour && <TourButton id={props.tour} />}
      </div>
    </header>
  );
}

// ------------------------------------------------------------------ console

const CATEGORY_COLORS: Record<string, string> = {
  icmp: PACKET_COLORS.icmp,
  tcp: PACKET_COLORS.tcp,
  dns: PACKET_COLORS.dns,
  http: PACKET_COLORS.http,
  mcp: PACKET_COLORS.mcp,
  auth: PACKET_COLORS.ssh,
  firewall: "#fbbf24",
  link: "#f43f5e",
  routing: "#f43f5e",
  response: "#22d3ee",
  engine: "#64748b",
};

export const LogLine = memo(function LogLine({ e, onClick, selected }: { e: TelemetryEvent; onClick?: () => void; selected?: boolean }) {
  return (
    <div className={`line ${e.level} ${onClick ? "clickable" : ""} ${selected ? "selected" : ""}`} onClick={onClick}>
      <span className="t">{(e.t / 1000).toFixed(3).padStart(8)}s</span>
      <span className="cat" style={{ color: CATEGORY_COLORS[e.category] }}>{e.category}</span>
      <span className="src">{e.source}</span>
      <span className="msg">{e.message}</span>
    </div>
  );
});

export function Console({ logs, empty }: { logs: TelemetryEvent[]; empty: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [stick, setStick] = useState(true);
  const cats = Array.from(new Set(logs.map((l) => l.category))).sort();
  const shown = logs.filter((l) => !hidden.has(l.category)).slice(-300);

  useEffect(() => {
    if (stick) ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [shown.length, logs, stick]);

  return (
    <section className="console-wrap">
      <div className="console-bar">
        <span className="label">Telemetry</span>
        {cats.map((c) => (
          <button
            key={c}
            className={`chip ${hidden.has(c) ? "off" : ""}`}
            style={{ borderColor: CATEGORY_COLORS[c] }}
            onClick={() => setHidden((h) => {
              const n = new Set(h);
              if (n.has(c)) n.delete(c);
              else n.add(c);
              return n;
            })}
          >
            {c}
          </button>
        ))}
      </div>
      <div
        className="console"
        ref={ref}
        onScroll={(ev) => {
          const el = ev.currentTarget;
          setStick(el.scrollHeight - el.scrollTop - el.clientHeight < 30);
        }}
      >
        {shown.length === 0 && <div className="empty">{empty}</div>}
        {shown.map((e) => <LogLine key={e.id} e={e} />)}
      </div>
    </section>
  );
}

// --------------------------------------------------------- packet inspector

export function PacketInspector({ data, onClose, nodes }: {
  data: { packetId: number; result: { flight: InFlight; layers: Layer[] } | null };
  onClose: () => void;
  nodes: NetNode[];
}) {
  const name = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  return (
    <div className="inspector-card">
      <div className="inspector-head">
        <span>Packet #{data.packetId}</span>
        <button className="ghost" onClick={onClose}>✕</button>
      </div>
      {!data.result ? (
        <p className="hint">That packet already arrived. Pause the simulation, then click a packet to freeze it in place.</p>
      ) : (
        <>
          <div className="hint">
            {name(data.result.flight.from)} → {name(data.result.flight.to)}
            {data.result.flight.lost && <b className="bad"> · will be lost on this link</b>}
          </div>
          {data.result.layers.map((l, i) => (
            <div key={i} className="layer">
              <div className="layer-name">{l.name}</div>
              {Object.entries(l.fields).map(([k, v]) => (
                <div key={k} className="kv">
                  <span>{k}</span>
                  <code>{String(v)}</code>
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

// ----------------------------------------------------------- firewall editor

const EMPTY_RULE: FirewallRule = { id: "", action: "deny", direction: "in", proto: "tcp", src: "", dst: "", note: "" };

export function FirewallEditor({ rules, onApply }: { rules: FirewallRule[]; onApply: (r: FirewallRule[]) => void }) {
  const [draft, setDraft] = useState<FirewallRule[]>(rules);
  const [form, setForm] = useState<FirewallRule>(EMPTY_RULE);
  const [port, setPort] = useState("");
  const dirty = JSON.stringify(draft) !== JSON.stringify(rules);

  useEffect(() => setDraft(rules), [rules]);

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= draft.length) return;
    const n = [...draft];
    [n[i], n[j]] = [n[j], n[i]];
    setDraft(n);
  };

  return (
    <div className="fw">
      <p className="hint">Rules are checked top to bottom. The first match wins. No match means allow. Replies to allowed connections always pass (stateful).</p>
      <ol className="fw-list">
        {draft.map((r, i) => (
          <li key={r.id} className={r.action}>
            <div className="fw-main">
              <b className={r.action}>{r.action.toUpperCase()}</b> {r.direction} {r.proto}
              {r.src ? ` from ${r.src}` : ""}{r.dst ? ` to ${r.dst}` : ""}{r.dstPort !== undefined ? ` port ${r.dstPort}` : ""}
              {r.note && <div className="fw-note">{r.note}</div>}
            </div>
            <div className="fw-btns">
              <button className="ghost" onClick={() => move(i, -1)} title="Move up">↑</button>
              <button className="ghost" onClick={() => move(i, 1)} title="Move down">↓</button>
              <button className="ghost bad" onClick={() => setDraft(draft.filter((_, k) => k !== i))} title="Delete">✕</button>
            </div>
          </li>
        ))}
      </ol>
      <details className="fw-add">
        <summary>Add a rule</summary>
        <div className="grid2">
          <label>Action<select value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value as FirewallRule["action"] })}><option>deny</option><option>allow</option></select></label>
          <label>Direction<select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value as FirewallRule["direction"] })}><option>in</option><option>out</option><option>any</option></select></label>
          <label>Protocol<select value={form.proto} onChange={(e) => setForm({ ...form, proto: e.target.value as FirewallRule["proto"] })}><option>tcp</option><option>udp</option><option>icmp</option><option>any</option></select></label>
          <label>Dst port<input value={port} placeholder="any" onChange={(e) => setPort(e.target.value)} /></label>
          <label>Source<input value={form.src} placeholder="any (IP or CIDR)" onChange={(e) => setForm({ ...form, src: e.target.value })} /></label>
          <label>Destination<input value={form.dst} placeholder="any (IP or CIDR)" onChange={(e) => setForm({ ...form, dst: e.target.value })} /></label>
        </div>
        <label>Note<input value={form.note} placeholder="why this rule exists" onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
        <button
          onClick={() => {
            const r: FirewallRule = { ...form, id: `u${Date.now()}`, src: form.src || undefined, dst: form.dst || undefined, dstPort: port ? Number(port) : undefined };
            setDraft([r, ...draft]);
            setForm(EMPTY_RULE);
            setPort("");
          }}
        >
          Add to top
        </button>
      </details>
      <button className="primary" disabled={!dirty} onClick={() => onApply(draft)}>{dirty ? "Apply policy" : "Policy applied"}</button>
    </div>
  );
}

// ---------------------------------------------------------------- DNS editor

export function DnsEditor({ records, onApply }: { records: Record<string, string>; onApply: (r: Record<string, string>) => void }) {
  const [rows, setRows] = useState<Array<[string, string]>>(Object.entries(records));
  useEffect(() => setRows(Object.entries(records)), [records]);
  const dirty = JSON.stringify(rows) !== JSON.stringify(Object.entries(records));
  return (
    <div className="dns">
      <p className="hint">A records on the company DNS server (172.16.0.53). Names under cdn-sync.net are forwarded upstream.</p>
      {rows.map(([name, ip], i) => (
        <div key={i} className="dns-row">
          <input value={name} onChange={(e) => setRows(rows.map((r, k) => (k === i ? [e.target.value, r[1]] : r)))} />
          <input className="mono" value={ip} onChange={(e) => setRows(rows.map((r, k) => (k === i ? [r[0], e.target.value] : r)))} />
          <button className="ghost bad" onClick={() => setRows(rows.filter((_, k) => k !== i))}>✕</button>
        </div>
      ))}
      <button onClick={() => setRows([...rows, ["new.example", "0.0.0.0"]])}>Add record</button>
      <button className="primary" disabled={!dirty} onClick={() => onApply(Object.fromEntries(rows.filter(([n]) => n.trim())))}>
        {dirty ? "Apply zone" : "Zone applied"}
      </button>
    </div>
  );
}
