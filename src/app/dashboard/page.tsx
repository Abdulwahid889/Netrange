import type { Metadata } from "next";
import { AppShell } from "../../components/shell/AppShell";
import { Dashboard } from "../../components/shell/Dashboard";

export const metadata: Metadata = { title: "Dashboard · NetRange" };

export default function DashboardPage() {
  return (
    <AppShell>
      <div className="hub">
        <Dashboard />
      </div>
    </AppShell>
  );
}
