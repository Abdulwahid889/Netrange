import type { Metadata } from "next";
import { MissionsList } from "../../components/shell/MissionsList";
import { AppShell } from "../../components/shell/AppShell";

export const metadata: Metadata = { title: "Missions · NetRange" };

export default function MissionsPage() {
  return (
    <AppShell>
      <div className="hub">
        <section className="page-head">
          <div className="kicker">Practice</div>
          <h1>Something is broken. Find it.</h1>
          <p>No step-by-step guidance this time. Each mission breaks one thing in the company network, and you have the full toolset: ping, a browser, the packet inspector, the firewall policy, DNS records and the cables themselves. Best after Track 1 of the course.</p>
        </section>
        <MissionsList />
      </div>
    </AppShell>
  );
}
