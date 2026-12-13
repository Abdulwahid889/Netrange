import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteNav } from "../../components/SiteNav";
import { CHALLENGES } from "../../engine/challenges";

export const metadata: Metadata = { title: "Code Lab · NetRange" };

export default function CodePage() {
  return (
    <div className="site">
      <SiteNav />
      <section className="page-head">
        <div className="kicker">Code Lab</div>
        <h1>Write real code against a live network.</h1>
        <p>Your JavaScript runs on a machine inside the simulation and talks to the network through a small <code>net</code> API: ping, scan, resolve, fetch, watch logs, block IPs. Every call is async and runs in simulated time. The editor has autocomplete for the whole API.</p>
      </section>
      <pre className="code-sample left">{`const states = await Promise.all(
  ports.map((p) => net.scan("172.16.0.20", p))
);

net.on("auth", (e) => {
  if (e.fields.result === "failure") track(e.fields.src);
});`}</pre>
      <section className="card-list">
        {CHALLENGES.map((c) => (
          <Link key={c.id} href={`/code/${c.id}`} className="card mission-card">
            <div className="num">{String(c.number).padStart(2, "0")}</div>
            <div>
              <div className="topic">{c.topic}</div>
              <h3>{c.title}</h3>
              <p>{c.summary}</p>
            </div>
            <span className="go">Open editor →</span>
          </Link>
        ))}
      </section>
      <SiteFooter />
    </div>
  );
}
