import { notFound } from "next/navigation";
import { Lab } from "../../../components/Lab";
import { AppShell } from "../../../components/shell/AppShell";
import { MISSIONS } from "../../../engine/missions";

export function generateStaticParams() {
  return MISSIONS.map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = MISSIONS.find((x) => x.id === id);
  return { title: m ? `${m.title} · Learn · NetRange` : "NetRange" };
}

export default async function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const i = MISSIONS.findIndex((m) => m.id === id);
  if (i < 0) notFound();
  const next = MISSIONS[i + 1];
  return (
    <AppShell compact>
      <Lab mode={{ kind: "mission", id }} nextMission={next ? { id: next.id, title: next.title } : null} />
    </AppShell>
  );
}
