import type { Metadata } from "next";
import { LearnHub } from "../../components/course/LearnHub";
import { AppShell } from "../../components/shell/AppShell";

export const metadata: Metadata = { title: "Learn · NetRange" };

export default function LearnPage() {
  return (
    <AppShell>
      <div className="hub">
      <LearnHub />
      </div>
    </AppShell>
  );
}
