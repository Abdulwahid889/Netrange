import { notFound } from "next/navigation";
import { LessonPage } from "../../../components/course/LessonPage";
import { AppShell } from "../../../components/shell/AppShell";
import { ALL_LESSONS, findLesson } from "../../../curriculum/tracks";

export function generateStaticParams() {
  return ALL_LESSONS.map((l) => ({ id: l.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = findLesson(id);
  return { title: f ? `${f.lesson.title} · ${f.track.title} · NetRange` : "NetRange", description: f?.lesson.summary };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!findLesson(id)) notFound();
  return (
    <AppShell compact>
      <LessonPage key={id} id={id} />
    </AppShell>
  );
}
