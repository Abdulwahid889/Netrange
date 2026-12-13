"use client";

import Link from "next/link";
import { useCareer } from "../../career/career";
import { MISSIONS } from "../../engine/missions";

export function MissionsList() {
  const career = useCareer();
  return (
    <section className="card-list">
      {MISSIONS.map((m) => {
        const done = career.missions.includes(m.id);
        return (
          <Link key={m.id} href={`/learn/${m.id}`} className={`card mission-card ${done ? "is-done" : ""}`}>
            <div className="num">{done ? "✓" : String(m.number).padStart(2, "0")}</div>
            <div>
              <div className="topic">{m.topic}</div>
              <h3>{m.title}</h3>
              <p>{m.summary}</p>
            </div>
            <span className="go">{done ? "Fixed · replay →" : "Start →"}</span>
          </Link>
        );
      })}
    </section>
  );
}
