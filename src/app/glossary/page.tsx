import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteNav } from "../../components/SiteNav";
import { GLOSSARY } from "../../curriculum/glossary";
import { ALL_LESSONS } from "../../curriculum/tracks";

export const metadata: Metadata = { title: "Glossary · NetRange" };

export default function GlossaryPage() {
  const entries = Object.entries(GLOSSARY).sort((a, b) => a[1].term.localeCompare(b[1].term));
  return (
    <div className="site">
      <SiteNav />
      <section className="page-head">
        <div className="kicker">Glossary</div>
        <h1>Every term, in plain words.</h1>
        <p>{entries.length} terms from the course. Each one links to the lesson where it's taught.</p>
      </section>
      <dl className="glossary">
        {entries.map(([key, t]) => {
          const lesson = ALL_LESSONS.find((l) => l.id === t.lesson);
          return (
            <div key={key} id={key} className="gl-entry">
              <dt>{t.term}</dt>
              <dd>
                {t.def}
                {lesson && <Link href={`/lesson/${lesson.id}`} className="gl-link">Lesson {lesson.number}: {lesson.title} →</Link>}
              </dd>
            </div>
          );
        })}
      </dl>
      <SiteFooter />
    </div>
  );
}
