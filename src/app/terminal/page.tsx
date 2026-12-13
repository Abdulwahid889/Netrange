import type { Metadata } from "next";
import { AppShell } from "../../components/shell/AppShell";
import { TerminalPractice } from "../../components/terminal/TerminalPractice";

export const metadata: Metadata = { title: "Terminal · NetRange" };

export default function TerminalPage() {
  return (
    <AppShell compact>
      <TerminalPractice />
    </AppShell>
  );
}
