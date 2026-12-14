"use client";

import { useState } from "react";

// A small banner for the heavy workspaces (SOC, Code Lab). CSS hides it on
// screens wider than a phone, so desktop users never see it.
export function DesktopNote({ what }: { what: string }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <div className="desktop-note">
      <span>{what} works on a phone, but it is built for a bigger screen. A laptop makes it much easier.</span>
      <button className="ghost" onClick={() => setHidden(true)} aria-label="Dismiss">✕</button>
    </div>
  );
}
