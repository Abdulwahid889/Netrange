"use client";

import Link from "next/link";
import { MISSIONS } from "../../engine/missions";
import { TRACKS } from "../../curriculum/tracks";
import { useProgress } from "./progress";

export function LearnHub() {
  const { store, reset } = useProgress();
  const first = TRACKS[0];
  const doneCount = first.lessons.filter((l) => store[l.id]?.done).length;
  const nextLesson = first.lessons.find((l) => !store[l.id]?.done) ?? first.lessons[0];

  return (
    <>
      <section className="page-head">
        <div className="kicker">Learn</div>
        <h1>From "what is a network?" to hunting attackers.</h1>
        <p>Every lesson follows the same loop: read a plain-language explanation, see it happen in a live network, prove it with a hands-on task the simulation checks, then lock it in with a quiz. No sign-up. Your progress is saved in this browser.</p>
        <div className="loop">
          {["Read", "See it live", "Prove it", "Check it"].map((s, i) => (
            <div key={s}><span>{i + 1}</span>{s}</div>
          ))}
        </div>
      </section>

      {TRACKS.map((t) => {
        const available = t.lessons.length > 0;
        const done = t.lessons.filter((l) => store[l.id]?.done).length;
        return (
          <section key={t.id} className={`track ${available ? "" : "locked"}`}>
            <div className="track-head">
              <div>
                <div className="kicker">Track {t.number} · {t.level}</div>
                <h2>{t.title}</h2>
                <p>{t.summary}</p>
              </div>
              {available ? (
                <div className="track-progress">
                  <div className="bar"><div style={{ width: `${(done / t.lessons.length) * 100}%` }} /></div>
                  <span>{done} / {t.lessons.length} lessons</span>
                  <Link className="btn primary small" href={`/lesson/${t.id === first.id ? nextLesson.id : t.lessons[0].id}`}>
                    {done === 0 ? "Start track" : done === t.lessons.length ? "Review" : "Continue"} →
                  </Link>
                </div>
              ) : (
                <span className="soon">Coming soon</span>
              )}
            </div>
            <ol className="lesson-list">
              {available
                ? t.lessons.map((l) => {
                    const p = store[l.id];
                    return (
                      <li key={l.id}>
                        <Link href={`/lesson/${l.id}`} className={`lesson-row ${p?.done ? "done" : ""}`}>
                          <span className="ln">{p?.done ? "✓" : l.number}</span>
                          <span className="lt"><b>{l.title}</b><em>{l.summary}</em></span>
                          <span className="lm">{l.minutes} min{p?.lab && !p.done ? " · lab done" : ""}</span>
                        </Link>
                      </li>
                    );
                  })
                : t.planned?.map((title, i) => (
                    <li key={title}><div className="lesson-row disabled"><span className="ln">{i + 1}</span><span className="lt"><b>{title}</b></span></div></li>
                  ))}
            </ol>
          </section>
        );
      })}

      <section className="track">
        <div className="track-head">
          <div>
            <div className="kicker">Practice</div>
            <h2>Troubleshooting missions</h2>
            <p>No step-by-step help this time. Something is broken in the network and you have the full toolset to find and fix it. Best after Track 1.</p>
          </div>
        </div>
        <ol className="lesson-list">
          {MISSIONS.map((m) => (
            <li key={m.id}>
              <Link href={`/learn/${m.id}`} className="lesson-row">
                <span className="ln">{m.number}</span>
                <span className="lt"><b>{m.title}</b><em>{m.summary}</em></span>
                <span className="lm">{m.topic}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <p className="center hint reset-line">
        <Link href="/glossary">Glossary of every term</Link> · <button className="ghost" onClick={() => confirm("Reset all course progress?") && reset()}>Reset my progress</button>
      </p>
    </>
  );
}
