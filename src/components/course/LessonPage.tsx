"use client";

import Link from "next/link";
import { useCallback, useEffect } from "react";
import { careerEvent } from "../../career/career";
import { GLOSSARY } from "../../curriculum/glossary";
import { findLesson } from "../../curriculum/tracks";
import { LessonLab } from "./LessonLab";
import { useProgress } from "./progress";
import { BlockView, Inline } from "./Prose";
import { Quiz } from "./Quiz";

export function LessonPage({ id }: { id: string }) {
  const found = findLesson(id)!;
  const { lesson, track, next, prev } = found;
  const { store, update } = useProgress();
  const p = store[lesson.id] ?? {};
  const onLabDone = useCallback(() => {
    update(lesson.id, { lab: true });
    careerEvent({ type: "award", key: `lab:${lesson.id}`, xp: 40, label: `Lab complete: ${lesson.title}` });
  }, [update, lesson.id, lesson.title]);

  useEffect(() => {
    if (p.done) careerEvent({ type: "lesson", id: lesson.id, title: lesson.title });
  }, [p.done, lesson.id, lesson.title]);

  return (
    <div className="lesson-page">
      <article className="lesson-article">
        <nav className="lesson-nav">
          <Link href="/learn">Course</Link>
          <span className="sep">/</span>
          <span>Track {track.number}: {track.title}</span>
        </nav>
        <div className="lesson-dots">
          {track.lessons.map((l) => (
            <Link key={l.id} href={`/lesson/${l.id}`} title={`${l.number}. ${l.title}`}
              className={`ldot ${l.id === lesson.id ? "here" : ""} ${store[l.id]?.done ? "done" : ""}`}>{l.number}</Link>
          ))}
        </div>

        <header className="lesson-header">
          <div className="kicker">Lesson {lesson.number} · {track.level} · {lesson.minutes} min</div>
          <h1>{lesson.title}</h1>
          <p className="lede">{lesson.summary}</p>
          <div className="objectives-box">
            <b>By the end you'll be able to</b>
            <ul>{lesson.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
          </div>
        </header>

        {lesson.sections.map((s) => (
          <section key={s.heading} className="lesson-section">
            <h2>{s.heading}</h2>
            {s.blocks.map((b, i) => <BlockView key={i} b={b} />)}
          </section>
        ))}

        <section className="lesson-section">
          <h2>Hands-on lab</h2>
          <div className={`lab-status ${p.lab ? "good" : ""}`}>
            {p.lab ? "✓ Lab complete." : <>The live lab is on the right. Work through its {lesson.lab.steps.length} steps. Each one is checked by the simulation itself.</>}
          </div>
        </section>

        <section className="lesson-section">
          <h2>Check your understanding</h2>
          <Quiz questions={lesson.quiz} onFinish={(c, t) => {
            update(lesson.id, { quizBest: c, quizTotal: t });
            if (c / t >= 0.6) careerEvent({ type: "award", key: `quiz:${lesson.id}`, xp: 25, label: `Quiz passed: ${lesson.title}` });
            if (c === t) careerEvent({ type: "stat", name: "perfectQuizzes" });
          }} />
        </section>

        <section className="lesson-section">
          <h2>Key takeaways</h2>
          <ul className="takeaways">{lesson.takeaways.map((t) => <li key={t}><Inline text={t} /></li>)}</ul>
          <div className="terms">
            <span>New terms:</span>
            {lesson.terms.map((t) => (
              <Link key={t} href={`/glossary#${encodeURIComponent(t)}`} className="term-chip" title={GLOSSARY[t]?.def}>{GLOSSARY[t]?.term ?? t}</Link>
            ))}
          </div>
        </section>

        <section className={`finish-card ${p.done ? "done" : ""}`}>
          <div>
            <b>{p.done ? "Lesson complete" : "To complete this lesson"}</b>
            <span>
              {p.done
                ? "Nice work. Your progress is saved in this browser."
                : `${p.lab ? "✓" : "○"} Finish the lab   ${p.quizBest !== undefined && p.quizTotal && p.quizBest / p.quizTotal >= 0.6 ? "✓" : "○"} Score 60%+ on the quiz`}
            </span>
          </div>
          <div className="row-btns">
            {prev && <Link className="btn" href={`/lesson/${prev.id}`}>← {prev.title}</Link>}
            {next ? (
              <Link className="btn primary" href={`/lesson/${next.id}`}>Next: {next.title} →</Link>
            ) : (
              <Link className="btn primary" href="/learn">Track complete: practice missions →</Link>
            )}
          </div>
        </section>
      </article>

      <aside className="lesson-lab-pane">
        <LessonLab key={lesson.id} lessonId={lesson.id} lab={lesson.lab} onDone={onLabDone} />
      </aside>
    </div>
  );
}
