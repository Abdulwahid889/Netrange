"use client";

import Link from "next/link";
import { resetCareer, useCareer } from "../../career/career";
import { ACHIEVEMENTS, LEVELS, levelFor } from "../../career/core";
import { TRACKS } from "../../curriculum/tracks";
import { CHALLENGES } from "../../engine/challenges";
import { MISSIONS } from "../../engine/missions";
import { SCENARIOS } from "../../engine/scenarios";
import { useProgress } from "../course/progress";
import { Tour, TOURS } from "./Tour";

export function Dashboard() {
  const career = useCareer();
  const { store, reset } = useProgress();
  const lvl = levelFor(career.xp);
  const lessons = TRACKS[0].lessons;
  const lessonsDone = lessons.filter((l) => store[l.id]?.done).length;
  const nextLesson = lessons.find((l) => !store[l.id]?.done);
  const graded = SCENARIOS.filter((s) => career.scenarioBest[s.id]);
  const challengesTotal = CHALLENGES.filter((c) => c.check).length;
  const unlocked = ACHIEVEMENTS.filter((a) => career.achievements[a.id] !== undefined).length;

  return (
    <>
      <Tour id="dashboard" steps={TOURS.dashboard} />
      <section className="dash-head">
        <div>
          <div className="kicker">Analyst dashboard</div>
          <h1>{career.xp === 0 ? "Welcome to NetRange." : `Level ${lvl.level} · ${lvl.title}`}</h1>
          <p>{career.xp === 0
            ? "Start with the course, then fix broken networks, defend the SOC and write your own tools. Everything you do earns XP."
            : `${career.xp} XP${lvl.next !== null ? ` · ${lvl.next - career.xp} XP to ${LEVELS[lvl.level].title}` : " · max level"}`}</p>
          <div className="xp-bar big"><div style={{ width: `${Math.round(lvl.progress * 100)}%` }} /></div>
        </div>
        <div className="dash-next">
          <span className="kicker">Up next</span>
          {nextLesson ? (
            <>
              <b>Lesson {nextLesson.number}: {nextLesson.title}</b>
              <span>{nextLesson.summary}</span>
              <Link href={`/lesson/${nextLesson.id}`} className="btn primary small">{lessonsDone ? "Continue course" : "Start lesson 1"} →</Link>
            </>
          ) : (
            <>
              <b>Track 1 complete</b>
              <span>Time to defend the network.</span>
              <Link href="/defend" className="btn primary small">Pick a SOC scenario →</Link>
            </>
          )}
        </div>
      </section>

      <section className="stat-grid">
        <Link href="/learn" className="stat-card"><span>Course</span><b>{lessonsDone}<em>/{lessons.length}</em></b><small>lessons complete</small></Link>
        <Link href="/missions" className="stat-card"><span>Missions</span><b>{career.missions.length}<em>/{MISSIONS.length}</em></b><small>networks fixed</small></Link>
        <Link href="/defend" className="stat-card"><span>SOC</span><b>{graded.length}<em>/{SCENARIOS.length}</em></b><small>cases closed</small></Link>
        <Link href="/code" className="stat-card"><span>Code Lab</span><b>{career.challenges.filter((c) => c !== "scratchpad").length}<em>/{challengesTotal}</em></b><small>challenges passed</small></Link>
      </section>

      <section className="dash-cols">
        <div className="panel-card">
          <h2>SOC record</h2>
          {SCENARIOS.map((s) => {
            const best = career.scenarioBest[s.id];
            return (
              <Link key={s.id} href={`/defend/${s.id}`} className="record-row">
                <span className={`grade-chip ${best ? `l-${best.letter}` : ""}`}>{best?.letter ?? "–"}</span>
                <span className="rr-title">{s.title}</span>
                <span className="rr-meta">{best ? `${best.score}/100` : s.difficulty}</span>
              </Link>
            );
          })}
        </div>
        <div className="panel-card">
          <h2>Recent activity</h2>
          {career.log.length === 0 && <p className="hint">Nothing yet. Every lesson, fix, case and challenge shows up here.</p>}
          {career.log.slice(0, 9).map((l, i) => (
            <div key={i} className="activity-row">
              <span className="toast-xp">+{l.xp}</span>
              <span>{l.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="achievements" className="panel-card">
        <h2>Achievements <span className="count">{unlocked} / {ACHIEVEMENTS.length}</span></h2>
        <div className="ach-grid">
          {ACHIEVEMENTS.map((a) => {
            const got = career.achievements[a.id] !== undefined;
            return (
              <div key={a.id} className={`ach ${got ? "got" : ""}`} title={a.desc}>
                <span className="ach-icon">{got ? a.icon : "🔒"}</span>
                <div>
                  <b>{a.title}</b>
                  <span>{a.desc}</span>
                </div>
                <em>+{a.xp}</em>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel-card">
        <h2>Career ladder</h2>
        <div className="ladder">
          {LEVELS.map((l) => (
            <div key={l.level} className={`rung ${l.level <= lvl.level ? "reached" : ""} ${l.level === lvl.level ? "here" : ""}`}>
              <span>{l.level}</span>
              <b>{l.title}</b>
              <em>{l.xp} XP</em>
            </div>
          ))}
        </div>
      </section>

      <p className="center hint reset-line">
        Progress is saved in this browser only.{" "}
        <button className="ghost" onClick={() => {
          if (confirm("Reset all XP, achievements and course progress?")) {
            resetCareer();
            reset();
          }
        }}>Reset everything</button>
      </p>
    </>
  );
}
