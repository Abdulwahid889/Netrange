"use client";

import { NetworkMap } from "./NetworkMap";
import { useSim } from "./useSim";

/** The landing page map is not an animation: it's the real engine, running office traffic. */
export function LiveHero() {
  const sim = useSim({ kind: "sandbox" }, { speed: 0.05, background: true, maxLogs: 6 });
  const snap = sim.snap;
  return (
    <div className="hero-map">
      {snap && <NetworkMap nodes={sim.nodes} links={snap.links} inFlight={snap.inFlight} linkLoad={snap.linkLoad} now={snap.now} />}
      <div className="hero-ticker">
        <span className="live-pill"><span className="dot live" /> LIVE ENGINE · 20x slow motion</span>
        {sim.logs.slice(-3).map((e) => (
          <div key={e.id} className="tick-line"><b>{e.category}</b> {e.message}</div>
        ))}
      </div>
    </div>
  );
}
