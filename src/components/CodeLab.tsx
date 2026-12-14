"use client";

import Editor, { loader, type BeforeMount, type OnMount } from "@monaco-editor/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { careerEvent } from "../career/career";
import { NET_DTS } from "../engine/scripting";
import { Legend, NetworkMap } from "./NetworkMap";
import { Console, TopBar } from "./panels";
import { useSim } from "./useSim";
import { Tour, TOURS } from "./shell/Tour";
import { DesktopNote } from "./shell/DesktopNote";

const SPEEDS = [
  { label: "20x slow", value: 0.05 },
  { label: "4x slow", value: 0.25 },
  { label: "Real time", value: 1 },
  { label: "4x fast", value: 4 },
];

const storageKey = (id: string) => `netrange:code:${id}`;

// Serve Monaco from our own domain (copied into public/ by scripts/copy-monaco.mjs).
// Absolute URL: Monaco's language workers can't resolve a relative path.
if (typeof window !== "undefined") loader.config({ paths: { vs: `${window.location.origin}/monaco/vs` } });

export function CodeLab({ id, next }: { id: string; next?: { id: string; title: string } | null }) {
  const sim = useSim({ kind: "code", id }, { speed: 1, maxLogs: 600 });
  const { nodes, snap, send, challenge } = sim;
  const [code, setCode] = useState<string | null>(null);
  const [from, setFrom] = useState("laptop-a");
  const [hints, setHints] = useState(0);
  const outRef = useRef<HTMLDivElement>(null);
  const runRef = useRef<() => void>(() => {});
  const [editorFailed, setEditorFailed] = useState(false);
  const mounted = useRef(false);

  // If the editor can't load (offline, blocked), fall back to a plain textarea.
  useEffect(() => {
    const t = setTimeout(() => {
      if (!mounted.current) setEditorFailed(true);
    }, 10_000);
    return () => clearTimeout(t);
  }, []);

  // Touch-only devices (phones, tablets): Monaco's touch and on-screen keyboard
  // support is poor, so use the plain textarea there from the start.
  useEffect(() => {
    if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) setEditorFailed(true);
  }, []);

  // Load saved code (or the starter) once the challenge info arrives.
  useEffect(() => {
    if (!challenge || code !== null) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(storageKey(challenge.id));
    } catch {
      saved = null;
    }
    setCode(saved ?? challenge.starter);
    setFrom(challenge.from);
  }, [challenge, code]);

  useEffect(() => {
    if (!challenge || code === null) return;
    try {
      localStorage.setItem(storageKey(challenge.id), code);
    } catch {
      /* storage unavailable: fine */
    }
  }, [code, challenge]);

  useEffect(() => {
    outRef.current?.scrollTo({ top: outRef.current.scrollHeight });
  }, [sim.scriptLines]);

  const running = sim.scriptStatus.state === "running";
  const run = () => {
    if (code === null) return;
    sim.clearScript();
    send({ type: "runScript", code, from });
  };
  runRef.current = run;

  const beforeMount: BeforeMount = (monaco) => {
    const js = monaco.languages.typescript.javascriptDefaults;
    js.addExtraLib(NET_DTS, "ts:netrange/net.d.ts");
    js.setCompilerOptions({ target: monaco.languages.typescript.ScriptTarget.ES2020, lib: ["es2020"], allowNonTsExtensions: true, checkJs: true });
    // The script body runs inside an async function, so top-level await and return are fine.
    js.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false, diagnosticCodesToIgnore: [1108, 1375, 1378, 7044, 80005] });
    monaco.editor.defineTheme("netrange", {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: { "editor.background": "#070b12", "editor.lineHighlightBackground": "#0d1624", "editorGutter.background": "#070b12" },
    });
  };

  const onMount: OnMount = (editor, monaco) => {
    mounted.current = true;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current());
  };

  const verdict = sim.scriptStatus.verdict;
  useEffect(() => {
    if (verdict?.pass && challenge) careerEvent({ type: "challenge", id: challenge.id, title: challenge.title });
  }, [verdict, challenge]);
  const sources = nodes.filter((n) => n.kind === "host" || n.kind === "server" || n.kind === "external");

  return (
    <main className="codelab">
      <TopBar
        title={challenge ? `Code · ${challenge.number}. ${challenge.title}` : "Code Lab"}
        tag={challenge?.topic}
        now={snap?.now ?? 0}
        playing={sim.playing}
        speed={sim.speed}
        speeds={SPEEDS}
        onPlayPause={() => send({ type: sim.playing ? "pause" : "play" })}
        onSpeed={(v) => send({ type: "speed", value: v })}
        right={<button onClick={sim.restart} title="Throw away the simulation and start fresh">Reset network</button>}
        tour="code"
      />
      <DesktopNote what="The Code Lab" />
      <Tour id="code" steps={TOURS.code} />

      <section className="stage">
        {snap && (
          <NetworkMap
            nodes={nodes}
            links={snap.links}
            inFlight={snap.inFlight}
            linkLoad={snap.linkLoad}
            now={snap.now}
            selectedNode={challenge?.fromSelectable ? from : challenge?.from}
            onSelectNode={challenge?.fromSelectable ? setFrom : undefined}
          />
        )}
        <Legend />
        {sim.frozen && (
          <div className="success-card frozen">
            <div className="success-title">Your script froze the simulation</div>
            <p>A loop ran without ever awaiting, so simulated time could never move forward. Add an <code>await</code> inside long loops (for example <code>await net.sleep(10)</code>), then reset.</p>
            <div className="row-btns"><button className="primary" onClick={sim.restart}>Reset network</button></div>
          </div>
        )}
      </section>

      <aside className="editor-pane">
        {challenge && (
          <div className="brief-card">
            <p>{challenge.brief}</p>
            <div className="brief-row">
              {challenge.fromSelectable ? (
                <label className="inline">
                  Runs on
                  <select value={from} onChange={(e) => setFrom(e.target.value)}>
                    {sources.map((n) => <option key={n.id} value={n.id}>{n.label} ({n.ip})</option>)}
                  </select>
                </label>
              ) : (
                <span className="runs-on">Runs on <b>{nodes.find((n) => n.id === challenge.from)?.label}</b></span>
              )}
              {hints < challenge.hints.length && (
                <button className="ghost" onClick={() => setHints(hints + 1)}>Hint {hints + 1}/{challenge.hints.length}</button>
              )}
            </div>
            {challenge.hints.slice(0, hints).map((h, i) => <p key={i} className="hint-box">{h}</p>)}
          </div>
        )}

        <div className="editor-wrap">
          {code !== null && editorFailed && (
            <textarea
              className="fallback-editor"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") run();
              }}
            />
          )}
          {code !== null && !editorFailed && (
            <Editor
              height="100%"
              defaultLanguage="javascript"
              path={`${challenge?.id ?? "script"}.js`}
              value={code}
              onChange={(v) => setCode(v ?? "")}
              beforeMount={beforeMount}
              onMount={onMount}
              theme="netrange"
              options={{
                fontSize: 13,
                fontFamily: "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace",
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                tabSize: 2,
                padding: { top: 10 },
                renderLineHighlight: "line",
              }}
              loading={<div className="hint pad">Loading editor...</div>}
            />
          )}
        </div>

        <div className="run-bar">
          {running ? (
            <button className="danger" onClick={() => send({ type: "stopScript" })}>■ Stop</button>
          ) : (
            <button className="primary" disabled={sim.frozen} onClick={run}>▶ Run <span className="kbd">Ctrl+Enter</span></button>
          )}
          <button className="ghost" onClick={() => challenge && setCode(challenge.starter)}>Reset code</button>
          <span className={`status ${sim.scriptStatus.state}`}>{sim.scriptStatus.state}</span>
        </div>

        {verdict && (
          <div className={`verdict ${verdict.pass ? "pass" : "fail"}`}>
            <b>{verdict.pass ? "✓ Challenge passed" : "✗ Not yet"}</b>
            <span>{verdict.message}</span>
            {verdict.pass && (
              <div className="row-btns">
                {next ? <Link className="btn primary small" href={`/code/${next.id}`}>Next: {next.title} →</Link> : <Link className="btn small" href="/code">All challenges</Link>}
              </div>
            )}
          </div>
        )}

        <div className="script-out" ref={outRef}>
          {sim.scriptLines.length === 0 && <div className="empty">Output from print() shows up here.</div>}
          {sim.scriptLines.map((l, i) => (
            <div key={i} className={`out ${l.level}`}>
              <span className="t">{(l.t / 1000).toFixed(3)}s</span>
              <span>{l.text}</span>
            </div>
          ))}
        </div>
      </aside>

      <Console logs={sim.logs} empty="Network telemetry from your script's traffic streams here." />
    </main>
  );
}
