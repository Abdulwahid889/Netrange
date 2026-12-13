"use client";

import { memo } from "react";
import type { InFlight, Link, NetNode, PacketClass } from "../engine/types";

export const PACKET_COLORS: Record<PacketClass, string> = {
  icmp: "#38bdf8",
  tcp: "#94a3b8",
  dns: "#a78bfa",
  http: "#34d399",
  mcp: "#fb923c",
  ssh: "#f472b6",
};

interface Props {
  nodes: NetNode[];
  links: Link[];
  inFlight: InFlight[];
  linkLoad: Record<string, number>;
  now: number;
  selectedLink?: string | null;
  selectedNode?: string | null;
  inspectedPacket?: number | null;
  compact?: boolean;
  onSelectLink?: (id: string) => void;
  onSelectNode?: (id: string) => void;
  onSelectPacket?: (id: number) => void;
}

export const NetworkMap = memo(function NetworkMap(p: Props) {
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const interactive = !!p.onSelectLink;

  return (
    <svg className={`map ${p.compact ? "compact" : ""}`} viewBox="0 0 1000 560" role="img" aria-label="Network map">
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--grid)" strokeWidth="1" />
        </pattern>
        <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width="1000" height="560" fill="url(#grid)" />

      <rect x="16" y="22" width="352" height="520" rx="16" className="zone-box" />
      <text x="34" y="46" className="zone">OFFICE LAN · 10.0.1.0/24</text>
      <rect x="380" y="392" width="310" height="150" rx="16" className="zone-box dmz" />
      <text x="398" y="414" className="zone">DMZ · 172.16.0.0/24</text>
      <rect x="610" y="22" width="374" height="350" rx="16" className="zone-box internet" />
      <text x="966" y="46" className="zone" textAnchor="end">INTERNET</text>

      {p.links.map((l) => {
        const a = byId.get(l.a);
        const b = byId.get(l.b);
        if (!a || !b) return null;
        const load = p.linkLoad[l.id] ?? 0;
        const heat = load > 0 ? Math.min(1, Math.log10(load) / 7) : 0;
        const color = !l.up ? "var(--bad)" : l.lossRate > 0 ? "var(--warn)" : "var(--link)";
        const selected = p.selectedLink === l.id;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        return (
          <g key={l.id} className={interactive ? "link clickable" : "link"} onClick={() => p.onSelectLink?.(l.id)}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={22} />
            {heat > 0 && l.up && (
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--accent)" strokeOpacity={0.12 + heat * 0.35} strokeWidth={2 + heat * 10} strokeLinecap="round" />
            )}
            <line
              x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke={selected ? "var(--accent)" : color}
              strokeWidth={selected ? 3.5 : 2}
              strokeDasharray={l.up ? undefined : "6 6"}
            />
            {!p.compact && (
              <g transform={`translate(${mx}, ${my})`}>
                <rect x={-34} y={-11} width={68} height={22} rx={6} className="link-badge" />
                <text textAnchor="middle" dy="4" className="link-label">
                  {l.up ? `${l.latencyMs}ms${l.lossRate > 0 ? ` ${Math.round(l.lossRate * 100)}%` : ""}` : "DOWN"}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {p.inFlight.map((f) => {
        const a = byId.get(f.from);
        const b = byId.get(f.to);
        if (!a || !b) return null;
        const span = f.arriveAt - f.departAt || 1;
        let t = Math.min(1, Math.max(0, (p.now - f.departAt) / span));
        if (f.lost) t = Math.min(t, 0.5);
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const key = `${f.packetId}-${f.linkId}`;
        if (f.lost && t >= 0.5) {
          return (
            <path key={key} transform={`translate(${x}, ${y})`} d="M -6 -6 L 6 6 M 6 -6 L -6 6" stroke="var(--bad)" strokeWidth={3} strokeLinecap="round" />
          );
        }
        const inspected = p.inspectedPacket === f.packetId;
        return (
          <g key={key} className={p.onSelectPacket ? "packet clickable" : "packet"} onClick={() => p.onSelectPacket?.(f.packetId)}>
            {p.onSelectPacket && <circle cx={x} cy={y} r={14} fill="transparent" />}
            <circle cx={x} cy={y} r={p.compact ? 5 : 7} fill={PACKET_COLORS[f.cls]} filter="url(#glow)" />
            {inspected && <circle cx={x} cy={y} r={13} fill="none" stroke="#fff" strokeWidth={1.5} />}
            <title>{f.label}</title>
          </g>
        );
      })}

      {p.nodes.map((n) => (
        <g
          key={n.id}
          transform={`translate(${n.x}, ${n.y})`}
          className={`node ${p.onSelectNode ? "clickable" : ""} ${p.selectedNode === n.id ? "selected" : ""}`}
          onClick={() => p.onSelectNode?.(n.id)}
        >
          <rect x={-70} y={-34} width={140} height={68} rx={12} className={`node-box ${n.kind}`} />
          <NodeIcon kind={n.kind} />
          <text x={-26} y={-9} className="node-label">{n.label}</text>
          <text x={-26} y={8} className="node-ip">{n.ip}</text>
          {n.role && !p.compact && <text x={-26} y={23} className="node-role">{n.role}</text>}
        </g>
      ))}
    </svg>
  );
});

function NodeIcon({ kind }: { kind: NetNode["kind"] }) {
  const c = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <g transform="translate(-48, 0)" className={`node-icon ${kind}`}>
      {kind === "host" && (
        <>
          <rect x={-11} y={-10} width={22} height={14} rx={2} {...c} />
          <path d="M -14 8 L 14 8" {...c} />
        </>
      )}
      {kind === "router" && (
        <>
          <circle r={12} {...c} />
          <path d="M -7 0 L 7 0 M 0 -7 L 0 7 M 4 -3 L 7 0 L 4 3 M -4 -3 L -7 0 L -4 3" {...c} />
        </>
      )}
      {kind === "firewall" && <path d="M 0 -13 L 11 -8 L 11 1 C 11 8 5 12 0 14 C -5 12 -11 8 -11 1 L -11 -8 Z M -5 0 L -1 4 L 6 -4" {...c} />}
      {kind === "server" && (
        <>
          <rect x={-10} y={-12} width={20} height={10} rx={2} {...c} />
          <rect x={-10} y={2} width={20} height={10} rx={2} {...c} />
          <circle cx={5} cy={-7} r={1} fill="currentColor" />
          <circle cx={5} cy={7} r={1} fill="currentColor" />
        </>
      )}
      {kind === "external" && (
        <>
          <circle r={12} {...c} />
          <path d="M -12 0 L 12 0 M 0 -12 C -6 -6 -6 6 0 12 M 0 -12 C 6 -6 6 6 0 12" {...c} />
        </>
      )}
    </g>
  );
}

export function Legend() {
  return (
    <div className="legend">
      {(Object.keys(PACKET_COLORS) as PacketClass[]).map((k) => (
        <span key={k}>
          <i style={{ background: PACKET_COLORS[k] }} /> {k.toUpperCase()}
        </span>
      ))}
      <span>
        <i style={{ background: "var(--bad)" }} /> LOST
      </span>
    </div>
  );
}
