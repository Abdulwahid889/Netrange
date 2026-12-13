"use client";

import { useCareer } from "../../career/career";
import { SCENARIOS } from "../../engine/scenarios";

/** Best grade and the MITRE mapping. The mapping stays hidden until the case is closed once, since it gives the answer away. */
export function DefendGrades({ id }: { id: string }) {
  const best = useCareer().scenarioBest[id];
  const s = SCENARIOS.find((x) => x.id === id)!;
  if (!best) return <div className="best-grade muted">MITRE ATT&amp;CK mapping unlocks after you close this case.</div>;
  return (
    <>
      <div className="best-grade">Best: <span className={`grade-chip l-${best.letter}`}>{best.letter}</span> {best.score}/100</div>
      <div className="mitre small">
        {s.mitre.map((t) => (
          <span key={t.id} className={`mitre-tag ${t.framework === "ATLAS" ? "atlas" : ""}`} title={`${t.framework}: ${t.name}`}><b>{t.id}</b></span>
        ))}
      </div>
    </>
  );
}
