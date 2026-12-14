"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCareer } from "../../career/career";
import { levelFor } from "../../career/core";

type IconName = "dash" | "course" | "missions" | "glossary" | "shield" | "terminal" | "code" | "sandbox";

const NAV: Array<{ section: string; items: Array<{ href: string; label: string; icon: IconName; match?: string[] }> }> = [
  {
    section: "Learn",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "dash" },
      { href: "/learn", label: "Course", icon: "course", match: ["/learn", "/lesson"] },
      { href: "/missions", label: "Missions", icon: "missions", match: ["/missions", "/learn/"] },
      { href: "/glossary", label: "Glossary", icon: "glossary" },
    ],
  },
  {
    section: "Operations",
    items: [
      { href: "/defend", label: "SOC Scenarios", icon: "shield", match: ["/defend"] },
      { href: "/terminal", label: "Terminal", icon: "terminal" },
    ],
  },
  {
    section: "Tools",
    items: [
      { href: "/code", label: "Code Lab", icon: "code", match: ["/code"] },
      { href: "/sandbox", label: "Sandbox", icon: "sandbox" },
    ],
  },
];

function isActive(path: string, href: string, match?: string[]) {
  // Mission pages live under /learn/[id]; lessons under /lesson/[id].
  if (href === "/missions") return path === "/missions" || path.startsWith("/learn/");
  if (href === "/learn") return path === "/learn" || path.startsWith("/lesson/");
  return (match ?? [href]).some((m) => path === m || path.startsWith(`${m}/`));
}

export function AppShell({ children, compact = false }: { children: React.ReactNode; compact?: boolean }) {
  const path = usePathname() ?? "";
  const career = useCareer();
  const lvl = levelFor(career.xp);
  // Phones only: the sidebar becomes a slide-in menu. This tracks whether it is open.
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the menu whenever the user lands on a new page.
  useEffect(() => setMenuOpen(false), [path]);

  return (
    <div className={`shell ${compact ? "compact" : ""} ${menuOpen ? "menu-open" : ""}`}>
      {/* Phone-only top bar. Hidden on desktop by CSS. */}
      <header className="mobile-bar">
        <button className="menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen}>
          {menuOpen ? "✕" : "☰"}
        </button>
        <Link href="/" className="brand"><span className="logo">◆</span> NetRange</Link>
        <Link href="/dashboard" className="lvl-badge mobile-lvl">Lv {lvl.level}</Link>
      </header>
      {menuOpen && <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />}
      <aside className="sidebar">
        <Link href="/" className="side-brand" title="NetRange home">
          <span className="logo">◆</span>
          <span className="side-label">NetRange</span>
        </Link>
        <nav className="side-nav">
          {NAV.map((g) => (
            <div key={g.section} className="side-group">
              <div className="side-section">{g.section}</div>
              {g.items.map((it) => (
                <Link key={it.href} href={it.href} className={`side-item ${isActive(path, it.href, it.match) ? "active" : ""}`} title={it.label}>
                  <Icon name={it.icon} />
                  <span className="side-label">{it.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <Link href="/dashboard#achievements" className="side-career" title={`Level ${lvl.level} · ${lvl.title} · ${career.xp} XP`}>
          <div className="side-level">
            <span className="lvl-badge">Lv {lvl.level}</span>
            <span className="side-label lvl-title">{lvl.title}</span>
          </div>
          <div className="xp-bar"><div style={{ width: `${Math.round(lvl.progress * 100)}%` }} /></div>
          <div className="side-label xp-text">
            <span>{career.xp} XP</span>
            <span>{lvl.next !== null ? `${lvl.next} XP` : "MAX"}</span>
          </div>
        </Link>
      </aside>
      <div className="shell-main">{children}</div>
    </div>
  );
}

export function Icon({ name }: { name: IconName }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" className="side-icon" aria-hidden>
      {name === "dash" && <><rect x="3" y="3" width="7" height="9" rx="1.5" {...p} /><rect x="14" y="3" width="7" height="5" rx="1.5" {...p} /><rect x="14" y="12" width="7" height="9" rx="1.5" {...p} /><rect x="3" y="16" width="7" height="5" rx="1.5" {...p} /></>}
      {name === "course" && <><path d="M3 6.5 12 3l9 3.5-9 3.5z" {...p} /><path d="M7 8.5v5c0 1.5 2.5 3 5 3s5-1.5 5-3v-5" {...p} /></>}
      {name === "missions" && <><path d="M14.5 5.5a4 4 0 0 0-5.3 5.3L4 16v4h4l5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.5-2.5z" {...p} /></>}
      {name === "glossary" && <><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" {...p} /><path d="M5 17a3 3 0 0 1 3-3h11" {...p} /></>}
      {name === "shield" && <path d="M12 3 20 6v6c0 4.5-3.5 7.5-8 9-4.5-1.5-8-4.5-8-9V6z" {...p} />}
      {name === "terminal" && <><rect x="3" y="4" width="18" height="16" rx="2" {...p} /><path d="m7 9 3 3-3 3M12.5 15H17" {...p} /></>}
      {name === "code" && <path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" {...p} />}
      {name === "sandbox" && <><circle cx="6" cy="6" r="2.5" {...p} /><circle cx="18" cy="6" r="2.5" {...p} /><circle cx="12" cy="18" r="2.5" {...p} /><path d="M8 7.5 10.8 16M16 7.5 13.2 16M8.5 6h7" {...p} /></>}
    </svg>
  );
}
