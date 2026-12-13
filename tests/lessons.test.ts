import { describe, expect, it } from "vitest";
import { LESSON_LABS } from "../src/engine/lessons";
import { Session } from "../src/engine/session";

const NEWS = "93.184.216.34";

/** Plays each lesson lab the way a learner would, using the real engine. */
const PLAYTHROUGHS: Record<string, (s: Session) => void> = {
  "what-is-a-network": (s) => {
    const { sim } = s.world;
    sim.ping("laptop-a", "172.16.0.20", { count: 1 });
    sim.runUntil(sim.now + 3);
    const id = sim.snapshot().inFlight[0]?.packetId;
    if (id) s.lessonSignal({ type: "action", name: "inspect", layers: sim.inspect(id)!.layers });
    s.world.browse("laptop-b", "http://intranet.corp/");
  },
  "ip-addresses": (s) => {
    s.world.sim.ping("laptop-a", "10.0.1.11", { count: 1 });
    s.world.sim.runToCompletion();
    s.world.sim.ping("laptop-a", NEWS, { count: 1 });
    s.world.sim.runToCompletion();
    s.world.sim.ping("laptop-a", "10.0.1.99", { count: 1 });
  },
  "packets-and-layers": (s) => {
    const { sim } = s.world;
    s.world.browse("laptop-a", "http://intranet.corp/");
    const seen = new Set<string>();
    for (let t = 0; t < 400; t += 0.25) {
      sim.runUntil(t);
      for (const f of sim.snapshot().inFlight) {
        const r = sim.inspect(f.packetId);
        if (!r) continue;
        const key = r.layers.map((l) => l.name + (l.fields.flags ?? "")).join("/");
        if (seen.has(key)) continue;
        seen.add(key);
        s.lessonSignal({ type: "action", name: "inspect", layers: r.layers });
      }
    }
  },
  "latency-bandwidth-loss": (s) => {
    const { sim } = s.world;
    sim.ping("laptop-a", NEWS, { count: 4 });
    sim.runToCompletion();
    sim.setLink("l-fw-isp", { latencyMs: 100 });
    sim.ping("laptop-a", NEWS, { count: 4 });
    sim.runToCompletion();
    sim.setLink("l-fw-isp", { latencyMs: 20, lossRate: 0.5 });
    sim.ping("laptop-a", NEWS, { count: 10 });
    sim.runToCompletion();
    sim.setLink("l-fw-isp", { lossRate: 0 });
    sim.ping("laptop-a", NEWS, { count: 10 });
  },
  "routing-and-ttl": (s) => {
    const { sim } = s.world;
    for (const ttl of [1, 2, 3]) {
      sim.ping("laptop-a", NEWS, { count: 1, ttl });
      sim.runToCompletion();
    }
    sim.setLink("l-fw-isp", { up: false });
    sim.ping("laptop-a", NEWS, { count: 1 });
    sim.runToCompletion();
    sim.setLink("l-fw-isp", { up: true });
    sim.ping("laptop-a", NEWS, { count: 1 });
  },
  "ports-and-services": (s) => {
    s.portTest("laptop-a", "172.16.0.20", 80);
    s.world.sim.runToCompletion();
    s.portTest("laptop-a", "172.16.0.20", 3306);
    s.world.sim.runToCompletion();
    s.portTest("laptop-a", "172.16.0.53", 80);
    s.world.sim.runToCompletion();
    s.portTest("unknown", "172.16.0.20", 3306);
  },
  "page-load-journey": (s) => {
    const { sim } = s.world;
    s.world.browse("laptop-a", "http://intranet.corp/");
    for (let t = 0; t < 400; t += 0.25) {
      sim.runUntil(t);
      for (const f of sim.snapshot().inFlight) {
        const r = sim.inspect(f.packetId);
        if (r) s.lessonSignal({ type: "action", name: "inspect", layers: r.layers });
      }
    }
  },
};

describe("course lesson labs", () => {
  it("every lab has a playthrough", () => {
    expect(Object.keys(PLAYTHROUGHS).sort()).toEqual(Object.keys(LESSON_LABS).sort());
  });

  for (const [id, play] of Object.entries(PLAYTHROUGHS)) {
    it(`${id}: all steps complete when done for real`, () => {
      const s = new Session({ kind: "lesson", id }, 4);
      play(s);
      s.world.sim.runToCompletion(s.world.sim.now + 20_000);
      expect(s.lessonDone).toEqual(LESSON_LABS[id].steps.map(() => true));
    });
  }

  it("steps must be done in order", () => {
    const s = new Session({ kind: "lesson", id: "routing-and-ttl" }, 4);
    s.world.sim.ping("laptop-a", NEWS, { count: 1, ttl: 3 }); // that's step 3, not step 1
    s.world.sim.runToCompletion();
    expect(s.lessonDone.some(Boolean)).toBe(false);
  });

  it("same-subnet traffic is switched: TTL stays 64", () => {
    const s = new Session({ kind: "lesson", id: "ip-addresses" }, 4);
    const ttls: unknown[] = [];
    s.world.sim.onTelemetry((e) => e.fields.rtt_ms !== undefined && ttls.push(e.fields.ttl));
    s.world.sim.ping("laptop-a", "10.0.1.11", { count: 1 });
    s.world.sim.runToCompletion();
    expect(ttls).toEqual([64]);
  });
});
