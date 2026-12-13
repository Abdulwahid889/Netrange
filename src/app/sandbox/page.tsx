import type { Metadata } from "next";
import { Lab } from "../../components/Lab";

export const metadata: Metadata = { title: "Sandbox · NetRange" };

export default function SandboxPage() {
  return <Lab mode={{ kind: "sandbox" }} />;
}
