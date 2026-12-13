import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "../../components/shell/AppShell";
import { SCENARIOS } from "../../engine/scenarios";
import { DefendGrades } from "../../components/shell/DefendGrades";

export const metadata: Metadata = { title: "Defend · NetRange" };

export default function DefendPage() {
  return (
    <AppShell>
      <div className="hub">
      <section className="page-head">
        <div className="kicker">Defend mode</div>
        <h1>Your shift in the SOC starts now.</h1>
        <p>A real attack runs inside the same simulated network, hidden in normal office traffic. Write detection rules, hunt through the logs, contain the threat and close the case. You're graded on speed, accuracy and false positives.</p>
      </section>
      <section className="card-list two">
        {SCENARIOS.map((s) => (
          <Link key={s.id} href={`/defend/${s.id}`} className="card scenario-card">
            <div className={`diff ${s.difficulty.toLowerCase()}`}>{s.difficulty}</div>
            <h3>{s.title}</h3>
            <p>{s.summary}</p>
            <DefendGrades id={s.id} />
            <span className="go">Start shift →</span>
          </Link>
        ))}
      </section>
      </div>
    </AppShell>
  );
}
