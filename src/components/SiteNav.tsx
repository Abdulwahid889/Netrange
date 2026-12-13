import Link from "next/link";
 
export function SiteNav() {
  return (
    <nav className="site-nav">
      <Link href="/" className="brand"><span className="logo">◆</span> NetRange</Link>
      <div className="site-links">
        <Link href="/learn">Course</Link>
        <Link href="/defend">SOC</Link>
        <Link href="/terminal">Terminal</Link>
        <Link href="/code">Code Lab</Link>
        <Link href="/glossary">Glossary</Link>
      </div>
      <div className="nav-ctas">
        <Link href="/dashboard" className="btn small">Open the app</Link>
        <Link href="/lesson/what-is-a-network" className="btn primary small">Start learning</Link>
      </div>
    </nav>
  );
}
 
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div><span className="logo">◆</span> NetRange. A discrete-event network and SOC simulator that runs entirely in your browser.</div>
      <div>Built by Abdul Khan</div>
      <div className="foot-links">
        <Link href="/learn">Learn</Link>
        <Link href="/defend">Defend</Link>
        <Link href="/code">Code Lab</Link>
        <Link href="/sandbox">Sandbox</Link>
      </div>
    </footer>
  );
}
 