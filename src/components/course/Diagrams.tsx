import type { DiagramId } from "../../curriculum/types";

// Hand-drawn SVG diagrams for the course. All use the site palette via CSS classes.

const C = {
  box: { className: "dg-box" },
  text: "dg-text",
  small: "dg-small",
  accent: "dg-accent",
};

function Box({ x, y, w, h, label, sub, tone }: { x: number; y: number; w: number; h: number; label: string; sub?: string; tone?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} className={`dg-box ${tone ?? ""}`} />
      <text x={x + w / 2} y={y + h / 2 + (sub ? -3 : 4)} textAnchor="middle" className={C.text}>{label}</text>
      {sub && <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" className={C.small}>{sub}</text>}
    </g>
  );
}

function Arrow({ x1, y1, x2, y2, label, tone }: { x1: number; y1: number; x2: number; y2: number; label?: string; tone?: string }) {
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} className={`dg-line ${tone ?? ""}`} markerEnd="url(#dg-arrow)" />
      {label && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 8} textAnchor="middle" className={C.small}>{label}</text>}
    </g>
  );
}

function Frame({ h, children }: { h: number; children: React.ReactNode }) {
  return (
    <svg viewBox={`0 0 640 ${h}`} className="diagram-svg" role="img">
      <defs>
        <marker id="dg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" className="dg-arrowhead" />
        </marker>
      </defs>
      {children}
    </svg>
  );
}

export function Diagram({ id }: { id: DiagramId }) {
  switch (id) {
    case "network-basic":
      return (
        <Frame h={170}>
          <Box x={40} y={50} w={140} h={70} label="Laptop" sub="node" />
          <Box x={460} y={50} w={140} h={70} label="Server" sub="node" />
          <line x1={180} y1={85} x2={460} y2={85} className="dg-line thick" />
          <text x={320} y={140} textAnchor="middle" className={C.small}>link (cable, Wi-Fi, fiber)</text>
          <rect x={250} y={74} width={34} height={22} rx={4} className="dg-packet" />
          <rect x={330} y={74} width={34} height={22} rx={4} className="dg-packet" />
          <text x={320} y={60} textAnchor="middle" className={C.accent}>packets</text>
        </Frame>
      );

    case "lan-vs-internet":
      return (
        <Frame h={230}>
          <rect x={20} y={20} width={260} height={190} rx={14} className="dg-zone" />
          <text x={36} y={42} className={C.small}>YOUR LAN</text>
          <Box x={40} y={60} w={100} h={44} label="Laptop" />
          <Box x={40} y={140} w={100} h={44} label="Phone" />
          <Box x={170} y={100} w={90} h={44} label="Router" tone="router" />
          <line x1={140} y1={82} x2={170} y2={115} className="dg-line" />
          <line x1={140} y1={162} x2={170} y2={130} className="dg-line" />
          <rect x={340} y={20} width={280} height={190} rx={14} className="dg-zone internet" />
          <text x={356} y={42} className={C.small}>THE INTERNET: other networks</text>
          <Box x={360} y={100} w={90} h={44} label="ISP router" tone="router" />
          <Box x={500} y={60} w={100} h={44} label="Web server" />
          <Box x={500} y={140} w={100} h={44} label="Other LAN" />
          <line x1={260} y1={122} x2={360} y2={122} className="dg-line thick" />
          <line x1={450} y1={115} x2={500} y2={82} className="dg-line" />
          <line x1={450} y1={130} x2={500} y2={162} className="dg-line" />
        </Frame>
      );

    case "ip-anatomy":
      return (
        <Frame h={190}>
          <text x={320} y={40} textAnchor="middle" className="dg-big">10.0.1.10/24</text>
          {["10", "0", "1", "10"].map((o, i) => (
            <g key={i}>
              <rect x={70 + i * 130} y={70} width={110} height={50} rx={8} className={`dg-box ${i < 3 ? "net" : "host"}`} />
              <text x={125 + i * 130} y={101} textAnchor="middle" className="dg-text">{o}</text>
              <text x={125 + i * 130} y={138} textAnchor="middle" className={C.small}>8 bits</text>
            </g>
          ))}
          <text x={255} y={168} textAnchor="middle" className="dg-net-label">network part: first 24 bits (the street)</text>
          <text x={515} y={168} textAnchor="middle" className="dg-host-label">host part (the house)</text>
        </Frame>
      );

    case "company-map":
      return (
        <Frame h={270}>
          <rect x={10} y={10} width={200} height={250} rx={12} className="dg-zone" />
          <text x={24} y={30} className={C.small}>OFFICE LAN 10.0.1.0/24</text>
          <Box x={24} y={44} w={110} h={38} label="Laptop A .10" />
          <Box x={24} y={96} w={110} h={38} label="Laptop B .11" />
          <Box x={24} y={148} w={110} h={38} label="Agent .20" />
          <Box x={140} y={96} w={60} h={38} label=".1" sub="router" tone="router" />
          <Box x={250} y={96} w={100} h={38} label="Firewall" tone="fw" />
          <rect x={225} y={168} width={160} height={92} rx={12} className="dg-zone dmz" />
          <Box x={235} y={180} w={70} h={40} label="Web .20" />
          <Box x={310} y={180} w={68} h={40} label="DNS .53" />
          <text x={238} y={248} className={C.small}>DMZ 172.16.0.0/24</text>
          <rect x={410} y={10} width={220} height={250} rx={12} className="dg-zone internet" />
          <text x={424} y={30} className={C.small}>INTERNET (public)</text>
          <Box x={424} y={96} w={90} h={38} label="ISP router" tone="router" />
          <Box x={524} y={44} w={96} h={38} label="ToolHub" />
          <Box x={524} y={96} w={96} h={38} label="News Site" />
          <Box x={524} y={148} w={96} h={38} label="Unknown" />
          <line x1={200} y1={115} x2={250} y2={115} className="dg-line" />
          <line x1={350} y1={115} x2={424} y2={115} className="dg-line" />
          <line x1={290} y1={134} x2={270} y2={180} className="dg-line" />
          <line x1={310} y1={134} x2={344} y2={180} className="dg-line" />
        </Frame>
      );

    case "packet-layers":
      return (
        <Frame h={220}>
          <rect x={20} y={20} width={600} height={180} rx={12} className="dg-layer ip" />
          <text x={36} y={44} className="dg-layer-title">IP header</text>
          <text x={36} y={62} className={C.small}>src 10.0.1.10 · dst 172.16.0.20 · ttl 64</text>
          <rect x={60} y={76} width={540} height={110} rx={10} className="dg-layer tcp" />
          <text x={76} y={98} className="dg-layer-title">TCP header</text>
          <text x={76} y={116} className={C.small}>src port 52739 · dst port 80 · flags PSH ACK · seq 866475</text>
          <rect x={100} y={128} width={480} height={48} rx={8} className="dg-layer app" />
          <text x={116} y={150} className="dg-layer-title">HTTP data</text>
          <text x={116} y={167} className={C.small}>GET / · Host: intranet.corp</text>
        </Frame>
      );

    case "latency-bandwidth":
      return (
        <Frame h={210}>
          <text x={20} y={30} className={C.small}>LOW BANDWIDTH, LOW LATENCY: short, thin pipe</text>
          <rect x={20} y={42} width={200} height={14} rx={7} className="dg-pipe" />
          <text x={20} y={110} className={C.small}>HIGH BANDWIDTH, HIGH LATENCY: long, wide pipe</text>
          <rect x={20} y={122} width={600} height={56} rx={16} className="dg-pipe" />
          <Arrow x1={20} y1={196} x2={620} y2={196} />
          <text x={320} y={208} textAnchor="middle" className={C.accent}>length = latency (time to arrive)</text>
          <line x1={630} y1={122} x2={630} y2={178} className="dg-line accent" />
          <text x={612} y={110} textAnchor="end" className={C.accent}>width = bandwidth (data per second)</text>
        </Frame>
      );

    case "rtt": {
      const hops = [
        { label: "Laptop A", x: 20 },
        { label: "Office Rtr", x: 150 },
        { label: "Firewall", x: 280 },
        { label: "ISP Rtr", x: 410 },
        { label: "News Site", x: 540 },
      ];
      const ms = ["2 ms", "1 ms", "20 ms", "18 ms"];
      return (
        <Frame h={190}>
          {hops.map((h) => <Box key={h.label} x={h.x} y={20} w={90} h={40} label={h.label} />)}
          {ms.map((m, i) => <Arrow key={m + i} x1={hops[i].x + 90} y1={40} x2={hops[i + 1].x} y2={40} label={m} tone="accent" />)}
          <line x1={65} y1={60} x2={65} y2={150} className="dg-line faint" />
          <line x1={585} y1={60} x2={585} y2={150} className="dg-line faint" />
          <Arrow x1={70} y1={100} x2={580} y2={100} label="request: 41 ms" tone="accent" />
          <Arrow x1={580} y1={140} x2={70} y2={140} label="reply: 41 ms" tone="good" />
          <text x={320} y={180} textAnchor="middle" className="dg-text">RTT ≈ 82 ms</text>
        </Frame>
      );
    }

    case "hops-ttl": {
      const hops = [
        { label: "Laptop A", ttl: "sends 64" },
        { label: "Office Rtr", ttl: "64 → 63" },
        { label: "Firewall", ttl: "63 → 62" },
        { label: "ISP Rtr", ttl: "62 → 61" },
        { label: "News Site", ttl: "gets 61" },
      ];
      return (
        <Frame h={200}>
          {hops.map((h, i) => (
            <g key={h.label}>
              <Box x={10 + i * 128} y={20} w={104} h={42} label={h.label} tone={i > 0 && i < 4 ? "router" : ""} />
              <text x={62 + i * 128} y={82} textAnchor="middle" className={C.accent}>{h.ttl}</text>
              {i < 4 && <Arrow x1={114 + i * 128} y1={41} x2={138 + i * 128} y2={41} />}
            </g>
          ))}
          <text x={20} y={125} className={C.small}>SENT WITH TTL 2:</text>
          <text x={20} y={147} className="dg-text">Laptop A (2) → Office Router (2 → 1) → Firewall (1 → 0): dropped</text>
          <text x={20} y={175} className="dg-warn-text">Firewall sends back: "time exceeded, from 10.0.0.1"</text>
        </Frame>
      );
    }

    case "ports":
      return (
        <Frame h={220}>
          <rect x={160} y={20} width={320} height={180} rx={12} className="dg-box" />
          <text x={320} y={46} textAnchor="middle" className="dg-text">Web Server · 172.16.0.20</text>
          {[
            { p: 22, app: "sshd", open: true },
            { p: 80, app: "web server", open: true },
            { p: 443, app: "nothing", open: false },
            { p: 3306, app: "nothing", open: false },
          ].map((d, i) => (
            <g key={d.p}>
              <rect x={180 + i * 74} y={70} width={60} height={90} rx={6} className={`dg-door ${d.open ? "open" : ""}`} />
              <text x={210 + i * 74} y={100} textAnchor="middle" className="dg-text">{d.p}</text>
              <text x={210 + i * 74} y={182} textAnchor="middle" className={d.open ? "dg-good-text" : C.small}>{d.app}</text>
            </g>
          ))}
          <Arrow x1={30} y1={115} x2={170} y2={115} label="SYN to :80" tone="accent" />
          <text x={560} y={110} textAnchor="middle" className={C.small}>open door = a program</text>
          <text x={560} y={126} textAnchor="middle" className={C.small}>is listening</text>
        </Frame>
      );

    case "page-load": {
      const steps = [
        { y: 40, from: "L", label: "DNS query: intranet.corp?", tone: "dns" },
        { y: 70, from: "R", label: "DNS answer: 172.16.0.20", tone: "dns" },
        { y: 110, from: "L", label: "SYN", tone: "tcp" },
        { y: 136, from: "R", label: "SYN-ACK", tone: "tcp" },
        { y: 162, from: "L", label: "ACK", tone: "tcp" },
        { y: 200, from: "L", label: "HTTP GET /", tone: "http" },
        { y: 228, from: "R", label: "HTTP 200 OK + page (several segments)", tone: "http" },
        { y: 266, from: "L", label: "FIN", tone: "tcp" },
        { y: 292, from: "R", label: "FIN-ACK", tone: "tcp" },
      ];
      return (
        <Frame h={320}>
          <text x={90} y={20} textAnchor="middle" className="dg-text">Laptop A</text>
          <text x={550} y={20} textAnchor="middle" className="dg-text">DNS / Web Server</text>
          <line x1={90} y1={28} x2={90} y2={310} className="dg-line faint" />
          <line x1={550} y1={28} x2={550} y2={310} className="dg-line faint" />
          {steps.map((s) => (
            <Arrow key={s.label} x1={s.from === "L" ? 95 : 545} y1={s.y} x2={s.from === "L" ? 545 : 95} y2={s.y + 10} label={s.label} tone={s.tone} />
          ))}
          <text x={8} y={58} className="dg-small-tag dns">1 DNS</text>
          <text x={8} y={140} className="dg-small-tag tcp">2 TCP</text>
          <text x={8} y={218} className="dg-small-tag http">3 HTTP</text>
          <text x={8} y={283} className="dg-small-tag tcp">4 FIN</text>
        </Frame>
      );
    }
  }
}
