import { describe, expect, it } from "vitest";
import { applyCareer, EMPTY_CAREER, levelFor, type CareerEvent, type CareerState } from "../src/career/core";

const run = (events: CareerEvent[], start: CareerState = EMPTY_CAREER) => {
  let s = start;
  const toasts = [];
  for (const e of events) {
    const r = applyCareer(s, e, 1000);
    s = r.state;
    toasts.push(...r.toasts);
  }
  return { s, toasts };
};

describe("career", () => {
  it("maps XP to levels", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, title: "Trainee", next: 100 });
    expect(levelFor(100).level).toBe(2);
    expect(levelFor(99999)).toMatchObject({ level: 10, next: null, progress: 1 });
  });

  it("one-time awards are only given once", () => {
    const { s } = run([
      { type: "lesson", id: "a", title: "A" },
      { type: "lesson", id: "a", title: "A" },
    ]);
    expect(s.awarded["lesson:a"]).toBe(60);
    expect(s.lessons).toEqual(["a"]);
    // 60 for the lesson + 20 for the "Day One" achievement
    expect(s.xp).toBe(80);
  });

  it("unlocks achievements from stats and announces level ups", () => {
    const { s, toasts } = run([{ type: "stat", name: "pings" }, { type: "award", key: "x", xp: 100, label: "x" }]);
    expect(s.achievements["hello-network"]).toBeDefined();
    expect(toasts.some((t) => t.kind === "achievement")).toBe(true);
    expect(toasts.some((t) => t.kind === "level" && t.level === 2)).toBe(true);
  });

  it("scenario XP only counts improvements, so replays can't be farmed", () => {
    const ev = (score: number): CareerEvent => ({ type: "scenario", id: "door-rattler", title: "Door Rattler", score, letter: "B", detected: true, falsePositives: 1 });
    const { s } = run([ev(70), ev(70), ev(60), ev(80)]);
    expect(s.scenarioBest["door-rattler"].score).toBe(80);
    // 80 from improvements + 30 "First Catch"
    expect(s.xp).toBe(110);
  });

  it("does not mutate the previous state", () => {
    const before = structuredClone(EMPTY_CAREER);
    applyCareer(EMPTY_CAREER, { type: "stat", name: "pings" });
    expect(EMPTY_CAREER).toEqual(before);
  });
});
