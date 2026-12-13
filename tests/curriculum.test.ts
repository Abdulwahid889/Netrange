import { describe, expect, it } from "vitest";
import { GLOSSARY } from "../src/curriculum/glossary";
import { ALL_LESSONS } from "../src/curriculum/tracks";
import { LESSON_LABS } from "../src/engine/lessons";
import type { Block } from "../src/curriculum/types";

const DIAGRAMS = ["network-basic", "lan-vs-internet", "ip-anatomy", "company-map", "packet-layers", "latency-bandwidth", "rtt", "hops-ttl", "ports", "page-load"];

function texts(b: Block): string[] {
  if (b.kind === "p" || b.kind === "callout" || b.kind === "code") return [b.text];
  if (b.kind === "list") return b.items;
  if (b.kind === "table") return [...b.head, ...b.rows.flat()];
  return [b.caption];
}

describe("curriculum content", () => {
  for (const l of ALL_LESSONS) {
    describe(l.id, () => {
      it("every lab step text has a matching engine check", () => {
        expect(LESSON_LABS[l.id]).toBeDefined();
        expect(l.lab.steps.length).toBe(LESSON_LABS[l.id].steps.length);
      });
      it("every [[term]] link and listed term exists in the glossary", () => {
        const all = [
          ...l.sections.flatMap((s) => s.blocks.flatMap(texts)),
          ...l.lab.steps.flatMap((s) => [s.text, s.hint]),
          l.lab.intro,
        ].join("\n");
        const keys = [...all.matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)].map((m) => m[1].toLowerCase());
        for (const k of [...keys, ...l.terms]) expect(GLOSSARY[k], `missing glossary term '${k}'`).toBeDefined();
      });
      it("diagrams exist and quiz answers are valid", () => {
        for (const s of l.sections) for (const b of s.blocks) if (b.kind === "diagram") expect(DIAGRAMS).toContain(b.id);
        for (const q of l.quiz) {
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(q.answer).toBeLessThan(q.options.length);
        }
      });
    });
  }
});
