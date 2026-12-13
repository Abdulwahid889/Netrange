"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { careerEvent } from "../../career/career";
import type { NetNode, TelemetryEvent } from "../../engine/types";
import { buildLogFiles } from "../../terminal/logfiles";
import { Shell } from "../../terminal/shell";

interface OutLine {
  id: number;
  text: string;
  kind: "cmd" | "out" | "err" | "sys";
}

const MAX_SHOWN = 400;
let lineId = 1;

export const QUICK_COMMANDS = [
  { label: "Who failed SSH logins most?", cmd: "grep Failed /var/log/auth.log | awk '{print $11}' | sort | uniq -c | sort -rn | head" },
  { label: "Blocked connections by port", cmd: "grep 'FW DENY' /var/log/firewall.log | grep -o 'DPT=[0-9]*' | sort | uniq -c | sort -rn" },
  { label: "Biggest uploads leaving", cmd: "grep 'FW FLOW' /var/log/firewall.log | grep 'DIR=out' | grep -o 'DST=[0-9.]* .*BYTES_OUT=[0-9]*' | sort -t= -k5 -n | tail -5" },
  { label: "Suspiciously long DNS names", cmd: "awk '{print $7, $9}' /var/log/dns/query.log | grep -E '[a-z0-9]{40,}' | tail -5" },
  { label: "Web requests by status", cmd: "awk '{print $9}' /var/log/nginx/access.log | sort | uniq -c" },
  { label: "AI agent tool calls", cmd: "grep tool_call /var/log/mcp/gateway.log | tail -5" },
  { label: "Look up an IP", cmd: "intel 185.220.101.66" },
];

export interface TerminalHandle {
  type: (cmd: string) => void;
}

/** A shell over the live logs. Every file is rebuilt from the engine's telemetry on each command. */
export const Terminal = memo(function Terminal({
  logs,
  nodes,
  onBlock,
  onIsolate,
  pending,
  onPendingUsed,
}: {
  logs: TelemetryEvent[];
  nodes: NetNode[];
  onBlock?: (ip: string) => void;
  onIsolate?: (id: string) => void;
  /** A command to place in the prompt (from a quick-command click). */
  pending?: string | null;
  onPendingUsed?: () => void;
}) {
  const logsRef = useRef(logs);
  logsRef.current = logs;
  const [lines, setLines] = useState<OutLine[]>([
    { id: lineId++, text: "NetRange SOC shell. Logs here are generated live by the network simulation.", kind: "sys" },
    { id: lineId++, text: "Type 'help' for commands, 'ls' for log files. Tab completes, ↑/↓ for history.", kind: "sys" },
  ]);
  const [input, setInput] = useState("");
  const [histIdx, setHistIdx] = useState<number | null>(null);
  const outRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const shell = useMemo(
    () => new Shell({ files: () => buildLogFiles(logsRef.current), block: onBlock, isolate: onIsolate, nodes }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodes, onBlock, onIsolate],
  );

  useEffect(() => {
    outRef.current?.scrollTo({ top: outRef.current.scrollHeight });
  }, [lines]);

  useEffect(() => {
    if (pending) {
      setInput(pending);
      inputRef.current?.focus();
      onPendingUsed?.();
    }
  }, [pending, onPendingUsed]);

  const run = () => {
    const cmd = input;
    setInput("");
    setHistIdx(null);
    const r = shell.run(cmd);
    if (r.clear) {
      setLines([]);
      return;
    }
    const echo: OutLine = { id: lineId++, text: cmd, kind: "cmd" };
    let body = r.out;
    const extra: OutLine[] = [];
    if (body.length > MAX_SHOWN) {
      extra.push({ id: lineId++, text: `(showing the last ${MAX_SHOWN} of ${body.length} lines; pipe into head, tail or grep to narrow it down)`, kind: "sys" });
      body = body.slice(-MAX_SHOWN);
    }
    setLines((cur) => [...cur, echo, ...extra, ...body.map((t) => ({ id: lineId++, text: t, kind: r.error ? ("err" as const) : ("out" as const) }))].slice(-1500));
    if (cmd.trim()) {
      careerEvent({ type: "stat", name: "commands" });
      if (r.stages >= 3 && !r.error) careerEvent({ type: "stat", name: "pipelines3" });
      if (r.intel && !r.error) careerEvent({ type: "stat", name: "intel" });
    }
  };

  return (
    <div className="term" onClick={() => inputRef.current?.focus()}>
      <div className="term-chrome">
        <span className="dots"><i /><i /><i /></span>
        <span className="term-title">analyst@netrange: ~</span>
        <span className="term-count">{logs.length} events</span>
      </div>
      <div className="term-out" ref={outRef}>
        {lines.map((l) => (
          <div key={l.id} className={`tl t-${l.kind}`}>
            {l.kind === "cmd" && <span className="prompt">analyst@netrange:~$ </span>}
            {l.text}
          </div>
        ))}
        <div className="tl input-line">
          <span className="prompt">analyst@netrange:~$ </span>
          <input
            ref={inputRef}
            value={input}
            spellCheck={false}
            autoComplete="off"
            aria-label="Terminal input"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") run();
              else if (e.key === "Tab") {
                e.preventDefault();
                setInput(shell.complete(input));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                const h = shell.history;
                if (!h.length) return;
                const i = histIdx === null ? h.length - 1 : Math.max(0, histIdx - 1);
                setHistIdx(i);
                setInput(h[i]);
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                const h = shell.history;
                if (histIdx === null) return;
                const i = histIdx + 1;
                if (i >= h.length) {
                  setHistIdx(null);
                  setInput("");
                } else {
                  setHistIdx(i);
                  setInput(h[i]);
                }
              } else if (e.key === "l" && e.ctrlKey) {
                e.preventDefault();
                setLines([]);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
});
