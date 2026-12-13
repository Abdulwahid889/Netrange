"use client";

import { useState } from "react";
import type { QuizQuestion } from "../../curriculum/types";
import { Inline } from "./Prose";

export function Quiz({ questions, onFinish }: { questions: QuizQuestion[]; onFinish: (correct: number, total: number) => void }) {
  const [picked, setPicked] = useState<Array<number | null>>(questions.map(() => null));
  const answered = picked.filter((p) => p !== null).length;
  const correct = picked.filter((p, i) => p === questions[i].answer).length;
  const finished = answered === questions.length;

  return (
    <div className="quiz">
      {questions.map((q, qi) => {
        const choice = picked[qi];
        return (
          <div key={qi} className="quiz-q">
            <div className="quiz-prompt"><span>{qi + 1}.</span> <Inline text={q.q} /></div>
            <div className="quiz-options">
              {q.options.map((o, oi) => {
                const state = choice === null ? "" : oi === q.answer ? "correct" : oi === choice ? "wrong" : "dim";
                return (
                  <button
                    key={oi}
                    className={`quiz-opt ${state}`}
                    disabled={choice !== null}
                    onClick={() => {
                      const next = [...picked];
                      next[qi] = oi;
                      setPicked(next);
                      if (next.every((p) => p !== null)) {
                        onFinish(next.filter((p, i) => p === questions[i].answer).length, questions.length);
                      }
                    }}
                  >
                    <Inline text={o} />
                  </button>
                );
              })}
            </div>
            {choice !== null && (
              <div className={`quiz-explain ${choice === q.answer ? "good" : "bad"}`}>
                <b>{choice === q.answer ? "Correct." : "Not quite."}</b> <Inline text={q.explain} />
              </div>
            )}
          </div>
        );
      })}
      <div className="quiz-score">
        {finished ? (
          <>
            <b>{correct} / {questions.length}</b> {correct / questions.length >= 0.6 ? "Passed." : "Review the lesson and try again (60% to pass)."}
            <button onClick={() => setPicked(questions.map(() => null))}>Retake quiz</button>
          </>
        ) : (
          <span>{answered} of {questions.length} answered</span>
        )}
      </div>
    </div>
  );
}
