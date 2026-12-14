"use client";

import { useCallback, useEffect, useState } from "react";

// First-visit guided tours. Each step can spotlight an element by CSS selector.

export interface TourStep {
  title: string;
  body: string;
  target?: string;
}

const EVENT = "netrange-tour";
const seenKey = (id: string) => `netrange:tour:${id}`;

export function replayTour(id: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
}

export function TourButton({ id }: { id: string }) {
  return (
    <button className="ghost tour-btn" title="Show the guided tour" onClick={() => replayTour(id)}>?</button>
  );
}

export function Tour({ id, steps, enabled = true }: { id: string; steps: TourStep[]; enabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let seen = false;
    try {
      seen = localStorage.getItem(seenKey(id)) === "1";
    } catch {
      seen = true;
    }
    if (seen) return;
    const t = setTimeout(() => {
      setI(0);
      setOpen(true);
    }, 700);
    return () => clearTimeout(t);
  }, [id, enabled]);

  useEffect(() => {
    const onReplay = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) return;
      setI(0);
      setOpen(true);
    };
    window.addEventListener(EVENT, onReplay);
    return () => window.removeEventListener(EVENT, onReplay);
  }, [id]);

  const step = steps[i];
  const measure = useCallback(() => {
    if (!open || !step?.target) return setRect(null);
    const el = document.querySelector(step.target);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [open, step]);

  useEffect(() => {
    measure();
    if (!open) return;
    const t = setInterval(measure, 400);
    window.addEventListener("resize", measure);
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", measure);
    };
  }, [measure, open]);

  // On a phone the panels are stacked, so the highlighted element may be below the fold.
  // Scroll it into view once when the step changes.
  useEffect(() => {
    if (!open || !step?.target) return;
    const el = document.querySelector(step.target);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: "center" });
  }, [open, step]);

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(seenKey(id), "1");
    } catch {
      /* ignore */
    }
  };

  if (!open || !step) return null;

  // Place the card next to the highlighted element, or in the middle of the screen.
  const W = Math.min(340, window.innerWidth - 28); // never wider than a phone screen
  let style: React.CSSProperties = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  if (rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 14;
    const spaceRight = vw - rect.right;
    if (spaceRight > W + pad * 2) style = { left: rect.right + pad, top: Math.min(Math.max(pad, rect.top), vh - 240) };
    else if (rect.left > W + pad * 2) style = { left: rect.left - W - pad, top: Math.min(Math.max(pad, rect.top), vh - 240) };
    else if (vh - rect.bottom > 230) style = { left: Math.min(Math.max(pad, rect.left), vw - W - pad), top: rect.bottom + pad };
    else style = { left: Math.min(Math.max(pad, rect.left), vw - W - pad), top: Math.max(pad, rect.top - 230) };
  }

  return (
    <div className="tour-layer">
      {rect ? (
        <div className="tour-spot" style={{ left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 }} />
      ) : (
        <div className="tour-dim" />
      )}
      <div className="tour-card" style={{ ...style, width: W }} role="dialog" aria-label={step.title}>
        <div className="tour-progress">
          {steps.map((_, k) => <span key={k} className={k <= i ? "on" : ""} />)}
        </div>
        <div className="tour-count">{i + 1} / {steps.length}</div>
        <h3>{step.title}</h3>
        <p>{step.body}</p>
        <div className="tour-btns">
          <button className="ghost" onClick={close}>Skip tour</button>
          {i > 0 && <button onClick={() => setI(i - 1)}>Back</button>}
          <button className="primary" onClick={() => (i + 1 < steps.length ? setI(i + 1) : close())}>{i + 1 < steps.length ? "Next" : "Got it"}</button>
        </div>
      </div>
    </div>
  );
}

export const TOURS: Record<string, TourStep[]> = {
  dashboard: [
    { title: "Welcome to NetRange", body: "You're a new analyst at a small company. This is a real simulated network: every packet, log and attack is computed live in your browser." },
    { title: "Everything lives in the sidebar", body: "Learn with the course, fix broken networks in Missions, defend the SOC, hunt in the Terminal, and build your own tools in the Code Lab.", target: ".sidebar" },
    { title: "Your career", body: "Everything you do earns XP. Level up from Trainee to Network Defender.", target: ".side-career" },
    { title: "Start here", body: "New to networking? Start lesson 1. It assumes you know nothing.", target: ".dash-next" },
    { title: "Achievements", body: "17 achievements to unlock, from your first ping to clearing every SOC scenario.", target: "#achievements" },
  ],
  sandbox: [
    { title: "The live network", body: "Dots are real packets. Click a cable to change its latency or loss, or cut it. Click a packet to open it layer by layer.", target: ".stage" },
    { title: "Your tools", body: "Ping, load pages, edit the firewall and DNS. Every change affects the simulation immediately.", target: ".panel" },
    { title: "Telemetry", body: "Every machine logs what it does. Filter by category with the chips.", target: ".console-wrap" },
    { title: "Time controls", body: "Real networks are fast. Slow motion lets you watch a TCP handshake happen.", target: ".topbar .controls" },
  ],
  soc: [
    { title: "The SIEM", body: "Every log from the firewall, DNS, web server, SSH and the AI agent's MCP gateway streams here. Click a line to see its fields.", target: ".siem" },
    { title: "Or use the terminal", body: "Switch to Terminal to grep the raw log files like a real analyst. Try the quick commands.", target: ".center-tabs" },
    { title: "Write detection rules", body: "Only your rules raise alerts. Noisy rules cost points, so be precise.", target: ".soc-right .tabs" },
    { title: "Respond and report", body: "Block the attacker or isolate a host, then close the case. You're graded on speed, accuracy and false positives.", target: ".topbar .controls" },
  ],
  code: [
    { title: "The challenge", body: "Read the brief. Your script runs on a real machine in the network.", target: ".brief-card" },
    { title: "The editor", body: "Full autocomplete for the net API. Start typing net. to see everything you can do.", target: ".editor-wrap" },
    { title: "Run it", body: "Ctrl+Enter runs your script. Every call happens in simulated time, so you can watch your packets on the map.", target: ".run-bar" },
    { title: "Output", body: "print() output, return values and the challenge verdict show up here.", target: ".script-out" },
  ],
  lesson: [
    { title: "Read on the left", body: "Plain-language explanations. Underlined words have definitions: hover them or click for the glossary.", target: ".lesson-article" },
    { title: "Do it on the right", body: "A live network for this lesson. Each step is checked by the simulation itself.", target: ".lab-steps" },
    { title: "Your tools", body: "Use these to complete the steps. Stuck? Every step has a hint.", target: ".lab-tools" },
    { title: "Finish with the quiz", body: "Scroll to the end of the lesson for a quick quiz. Lab done plus 60% on the quiz completes the lesson." },
  ],
  terminal: [
    { title: "A real shell over live logs", body: "grep, awk, sort, uniq and pipes, over log files the network is writing right now. Type 'help' to start.", target: ".term-main" },
    { title: "Quick commands", body: "Click one to load it into the prompt, then press Enter. Read it before you run it: that's how you learn the patterns.", target: ".quick-list" },
    { title: "Hunt practice", body: "Hide a random attack in the traffic and find it using only the terminal.", target: ".term-side" },
  ],
};
