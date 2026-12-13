"use client";

import { useEffect, useState } from "react";
import { applyCareer, EMPTY_CAREER, type CareerEvent, type CareerState, type Toast } from "./core";

// Browser side of the career system: saved in localStorage, no account needed.

const KEY = "netrange:career:v1";
const CHANGE = "netrange-career";
export const TOAST_EVENT = "netrange-toast";

export function readCareer(): CareerState {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...EMPTY_CAREER, ...(JSON.parse(raw) as CareerState) } : EMPTY_CAREER;
  } catch {
    return EMPTY_CAREER;
  }
}

/** Record something the player did. Safe to call repeatedly: one-time rewards are only given once. */
export function careerEvent(ev: CareerEvent): void {
  if (typeof window === "undefined") return;
  const { state, toasts } = applyCareer(readCareer(), ev);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(CHANGE));
  for (const t of toasts) window.dispatchEvent(new CustomEvent<Toast>(TOAST_EVENT, { detail: t }));
}

export function resetCareer(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(CHANGE));
}

export function useCareer(): CareerState {
  const [s, setS] = useState<CareerState>(EMPTY_CAREER);
  useEffect(() => {
    const sync = () => setS(readCareer());
    sync();
    window.addEventListener(CHANGE, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return s;
}
