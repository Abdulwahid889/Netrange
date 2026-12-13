import { parse } from "yaml";
import type { TelemetryEvent } from "./types";

// A small Sigma-inspired detection language.
//
//   - title: SSH brute force
//     source: auth              # telemetry category
//     match:                    # every condition must hold
//       result: failure
//       user: "in [admin, root]"
//     count: ">= 10"            # optional: threshold over a time window
//     distinct: user            # optional: count distinct values instead of events
//     window: 30s
//     group_by: src
//     severity: high
//
// Conditions: plain value (equals), "> n", ">= n", "< n", "<= n", "!= x",
// "contains x", "startswith x", "endswith x", "matches /regex/i", "in [a, b]".

export type Severity = "low" | "medium" | "high" | "critical";

type Predicate = (v: unknown) => boolean;

export interface CompiledRule {
  title: string;
  source?: string;
  conditions: Array<{ field: string; test: Predicate; text: string }>;
  count?: Predicate;
  countText?: string;
  distinct?: string;
  windowMs: number;
  groupBy?: string;
  severity: Severity;
}

export interface RuleError {
  rule: number;
  message: string;
}

export interface Alert {
  id: number;
  t: number;
  rule: string;
  severity: Severity;
  group: string;
  count: number;
  summary: string;
  events: TelemetryEvent[];
}

export function compileRules(text: string): { rules: CompiledRule[]; errors: RuleError[] } {
  const errors: RuleError[] = [];
  let doc: unknown;
  try {
    doc = parse(text);
  } catch (e) {
    return { rules: [], errors: [{ rule: 0, message: `YAML error: ${(e as Error).message.split("\n")[0]}` }] };
  }
  if (doc == null) return { rules: [], errors: [] };
  const list = Array.isArray(doc) ? doc : (doc as { rules?: unknown }).rules;
  if (!Array.isArray(list)) return { rules: [], errors: [{ rule: 0, message: "Expected a list of rules (each starting with '- title: ...')" }] };

  const rules: CompiledRule[] = [];
  list.forEach((raw, i) => {
    const n = i + 1;
    if (typeof raw !== "object" || raw === null) {
      errors.push({ rule: n, message: "Rule must be a mapping" });
      return;
    }
    const r = raw as Record<string, unknown>;
    if (typeof r.title !== "string" || !r.title.trim()) {
      errors.push({ rule: n, message: "Missing 'title'" });
      return;
    }
    const match = (r.match ?? {}) as Record<string, unknown>;
    if (typeof match !== "object" || Array.isArray(match)) {
      errors.push({ rule: n, message: `'${r.title}': 'match' must be a mapping of field: condition` });
      return;
    }
    if (!r.source && Object.keys(match).length === 0) {
      errors.push({ rule: n, message: `'${r.title}': needs a 'source' or at least one 'match' condition` });
      return;
    }
    try {
      const conditions = Object.entries(match).map(([field, cond]) => {
        if (field.startsWith("_")) throw new Error(`field '${field}' is not available`);
        return { field, test: condition(cond), text: `${field}: ${String(cond)}` };
      });
      const windowMs = parseWindow(r.window ?? "60s");
      const severity = (["low", "medium", "high", "critical"].includes(String(r.severity)) ? r.severity : "medium") as Severity;
      rules.push({
        title: r.title.trim(),
        source: r.source ? String(r.source) : undefined,
        conditions,
        count: r.count !== undefined ? numericCondition(r.count) : undefined,
        countText: r.count !== undefined ? String(r.count) : undefined,
        distinct: r.distinct ? String(r.distinct) : undefined,
        windowMs,
        groupBy: r.group_by ? String(r.group_by) : undefined,
        severity,
      });
    } catch (e) {
      errors.push({ rule: n, message: `'${r.title}': ${(e as Error).message}` });
    }
  });
  return { rules, errors };
}

function parseWindow(v: unknown): number {
  if (typeof v === "number") return v * 1000;
  const m = /^(\d+(?:\.\d+)?)\s*(ms|s|m)$/.exec(String(v).trim());
  if (!m) throw new Error(`bad window '${String(v)}' (use e.g. 500ms, 30s, 2m)`);
  const n = Number(m[1]);
  return m[2] === "ms" ? n : m[2] === "s" ? n * 1000 : n * 60_000;
}

function numericCondition(v: unknown): Predicate {
  if (typeof v === "number") return (x) => Number(x) >= v;
  return condition(v);
}

function condition(cond: unknown): Predicate {
  if (Array.isArray(cond)) {
    const set = cond.map(String);
    return (v) => set.includes(String(v));
  }
  if (typeof cond === "number" || typeof cond === "boolean") return (v) => v === cond || String(v) === String(cond);
  const s = String(cond).trim();

  let m = /^(>=|<=|>|<|!=|==)\s*(.+)$/.exec(s);
  if (m) {
    const [, op, rawRhs] = m;
    const rhs = unquote(rawRhs);
    const num = Number(rhs);
    const numeric = rhs !== "" && !Number.isNaN(num);
    return (v) => {
      if (op === "!=") return String(v) !== rhs;
      if (op === "==") return String(v) === rhs;
      if (!numeric || v === undefined || Number.isNaN(Number(v))) return false;
      const x = Number(v);
      return op === ">" ? x > num : op === ">=" ? x >= num : op === "<" ? x < num : x <= num;
    };
  }
  m = /^(contains|startswith|endswith)\s+(.+)$/i.exec(s);
  if (m) {
    const op = m[1].toLowerCase();
    const needle = unquote(m[2]).toLowerCase();
    return (v) => {
      const hay = String(v ?? "").toLowerCase();
      return op === "contains" ? hay.includes(needle) : op === "startswith" ? hay.startsWith(needle) : hay.endsWith(needle);
    };
  }
  m = /^matches\s+\/(.+)\/([a-z]*)$/i.exec(s);
  if (m) {
    let re: RegExp;
    try {
      re = new RegExp(m[1], m[2]);
    } catch {
      throw new Error(`invalid regex /${m[1]}/`);
    }
    return (v) => re.test(String(v ?? ""));
  }
  m = /^in\s*\[(.*)\]$/i.exec(s);
  if (m) {
    const set = m[1].split(",").map((x) => unquote(x.trim()));
    return (v) => set.includes(String(v));
  }
  const literal = unquote(s);
  return (v) => String(v) === literal;
}

function unquote(s: string): string {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1);
  return t;
}

function fieldValue(e: TelemetryEvent, field: string): unknown {
  if (field === "message") return e.message;
  if (field === "source") return e.source;
  if (field === "category") return e.category;
  return e.fields[field];
}

/** Runs compiled rules over a live telemetry stream and produces alerts. */
export class RuleEngine {
  private rules: CompiledRule[] = [];
  private state = new Map<string, Array<{ t: number; value: string; event: TelemetryEvent }>>();
  private cooldown = new Map<string, number>();
  private nextAlertId = 1;

  setRules(rules: CompiledRule[]): void {
    this.rules = rules;
    this.state.clear();
    this.cooldown.clear();
  }

  get ruleCount(): number {
    return this.rules.length;
  }

  process(e: TelemetryEvent): Alert[] {
    const out: Alert[] = [];
    for (const r of this.rules) {
      if (r.source && e.category !== r.source) continue;
      if (!r.conditions.every((c) => c.test(fieldValue(e, c.field)))) continue;

      const group = r.groupBy ? String(fieldValue(e, r.groupBy) ?? "") : "*";
      const key = `${r.title}|${group}`;
      const cooldownUntil = this.cooldown.get(key) ?? -Infinity;

      if (!r.count) {
        if (e.t < cooldownUntil) continue;
        this.cooldown.set(key, e.t + Math.min(r.windowMs, 5000));
        out.push(this.alert(r, e.t, group, 1, [e]));
        continue;
      }

      let list = this.state.get(key);
      if (!list) this.state.set(key, (list = []));
      list.push({ t: e.t, value: r.distinct ? String(fieldValue(e, r.distinct) ?? "") : "", event: e });
      while (list.length && list[0].t < e.t - r.windowMs) list.shift();
      const measure = r.distinct ? new Set(list.map((x) => x.value)).size : list.length;
      if (e.t >= cooldownUntil && r.count(measure)) {
        this.cooldown.set(key, e.t + r.windowMs);
        out.push(this.alert(r, e.t, group, measure, list.slice(-8).map((x) => x.event)));
      }
    }
    return out;
  }

  private alert(r: CompiledRule, t: number, group: string, count: number, events: TelemetryEvent[]): Alert {
    const what = r.distinct ? `${count} distinct ${r.distinct}` : `${count} event${count === 1 ? "" : "s"}`;
    return {
      id: this.nextAlertId++,
      t,
      rule: r.title,
      severity: r.severity,
      group,
      count,
      summary: `${r.title}${r.groupBy ? ` (${r.groupBy}=${group})` : ""}: ${what}${r.count ? ` in ${r.windowMs / 1000}s` : ""}`,
      events,
    };
  }
}
