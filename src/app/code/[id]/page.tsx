import { notFound } from "next/navigation";
import { CodeLab } from "../../../components/CodeLab";
import { AppShell } from "../../../components/shell/AppShell";
import { CHALLENGES } from "../../../engine/challenges";

export function generateStaticParams() {
  return CHALLENGES.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = CHALLENGES.find((x) => x.id === id);
  return { title: c ? `${c.title} · Code Lab · NetRange` : "NetRange" };
}

export default async function ChallengePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const i = CHALLENGES.findIndex((c) => c.id === id);
  if (i < 0) notFound();
  const next = CHALLENGES[i + 1];
  return (
    <AppShell compact>
      <CodeLab key={id} id={id} next={next && next.id !== "scratchpad" ? { id: next.id, title: next.title } : null} />
    </AppShell>
  );
}
