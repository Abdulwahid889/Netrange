import Link from "next/link";

export function SiteNav() {
  return (
    <nav className="site-nav">
      <Link href="/" className="brand"><span className="logo">◆</span> NetRange</Link>
      <div className="site-links">
        <Link href="/learn">Learn</Link>
        <Link href="/defend">Defend</Link>
        <Link href="/code">Code Lab</Link>
        <Link href="/sandbox">Sandbox</Link>
        <Link href="/glossary">Glossary</Link>
      </div>
      <Link href="/lesson/what-is-a-network" className="btn primary small">Start learning</Link>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div><span className="logo">◆</span> NetRange. A discrete-event network and SOC simulator that runs entirely in your browser.</div>
      <div className="foot-links">
        <Link href="/learn">Learn</Link>
        <Link href="/defend">Defend</Link>
        <Link href="/code">Code Lab</Link>
        <Link href="/sandbox">Sandbox</Link>
      </div>
    </footer>
  );
}
