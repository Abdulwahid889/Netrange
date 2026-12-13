import type { Metadata } from "next";
import { Lab } from "../../components/Lab";
import { AppShell } from "../../components/shell/AppShell";

export const metadata: Metadata = { title: "Sandbox · NetRange" };

export default function SandboxPage() {
  return (
    <AppShell compact>
      <Lab mode={{ kind: "sandbox" }} />
    </AppShell>
  );
}
