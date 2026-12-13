import { notFound } from "next/navigation";
import { Soc } from "../../../components/Soc";
import { AppShell } from "../../../components/shell/AppShell";
import { SCENARIOS } from "../../../engine/scenarios";

export function generateStaticParams() {
  return SCENARIOS.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = SCENARIOS.find((x) => x.id === id);
  return { title: s ? `${s.title} · Defend · NetRange` : "NetRange" };
}

export default async function ScenarioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SCENARIOS.some((s) => s.id === id)) notFound();
  return (
    <AppShell compact>
      <Soc scenarioId={id} />
    </AppShell>
  );
}
