import Link from "next/link";
import { Fragment } from "react";
import { GLOSSARY, glossaryKey } from "../../curriculum/glossary";
import type { Block } from "../../curriculum/types";
import { Diagram } from "./Diagrams";

/** Inline markup: **bold**, *italic*, `code`, [[glossary-key]] and [[glossary-key|shown text]]. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[\[[^\]]+\]\])/g);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
        if (p.startsWith("`") && p.endsWith("`")) return <code key={i}>{p.slice(1, -1)}</code>;
        if (p.startsWith("[[") && p.endsWith("]]")) {
          const [key, shown] = p.slice(2, -2).split("|");
          const term = GLOSSARY[glossaryKey(key)];
          const label = shown ?? key;
          if (!term) return <Fragment key={i}>{label}</Fragment>;
          return (
            <Link key={i} href={`/glossary#${encodeURIComponent(glossaryKey(key))}`} className="term" title={`${term.term}: ${term.def}`}>
              {label}
            </Link>
          );
        }
        if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

const CALLOUT_LABEL = { analogy: "Analogy", tip: "Tip", warn: "Watch out", real: "In the real world" } as const;

export function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case "p":
      return <p><Inline text={b.text} /></p>;
    case "list": {
      const items = b.items.map((it, i) => <li key={i}><Inline text={it} /></li>);
      return b.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case "callout":
      return (
        <aside className={`callout ${b.tone}`}>
          <div className="callout-title">{b.title ?? CALLOUT_LABEL[b.tone]}</div>
          <p><Inline text={b.text} /></p>
        </aside>
      );
    case "diagram":
      return (
        <figure className="diagram">
          <Diagram id={b.id} />
          <figcaption><Inline text={b.caption} /></figcaption>
        </figure>
      );
    case "code":
      return <pre className="lesson-code">{b.text}</pre>;
    case "table":
      return (
        <div className="table-wrap">
          <table>
            <thead><tr>{b.head.map((h) => <th key={h}><Inline text={h} /></th>)}</tr></thead>
            <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
  }
}
