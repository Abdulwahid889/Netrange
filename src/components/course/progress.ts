"use client";

import { useCallback, useEffect, useState } from "react";

// Course progress lives in the learner's browser (no account needed).

export interface LessonProgress {
  lab?: boolean;
  quizBest?: number;
  quizTotal?: number;
  done?: boolean;
}

type Store = Record<string, LessonProgress>;
const KEY = "netrange:progress:v1";
const EVENT = "netrange-progress";

function read(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Store;
  } catch {
    return {};
  }
}

function write(s: Store): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: progress just won't persist */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useProgress() {
  const [store, setStore] = useState<Store>({});
  useEffect(() => {
    const sync = () => setStore(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = useCallback((id: string, patch: Partial<LessonProgress>) => {
    const s = read();
    const cur = { ...s[id], ...patch };
    if (patch.quizBest !== undefined) cur.quizBest = Math.max(patch.quizBest, s[id]?.quizBest ?? 0);
    cur.done = !!cur.lab && cur.quizBest !== undefined && cur.quizTotal !== undefined && cur.quizBest / cur.quizTotal >= 0.6;
    s[id] = cur;
    write(s);
  }, []);

  const reset = useCallback(() => write({}), []);
  return { store, update, reset };
}
