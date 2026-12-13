import { LOG_FILES, type LogFiles } from "./logfiles";

// A small, honest Unix-style shell over the live log files.
// Supports pipes and the commands analysts actually reach for:
// cat, head, tail, grep, wc, sort, uniq, cut, awk '{print $N}', plus
// SOC helpers: intel (threat intel lookup), block, isolate.

export interface ShellHost {
  files: () => LogFiles;
  block?: (ip: string) => void;
  isolate?: (nodeId: string) => void;
  /** node id -> { label, ip } */
  nodes: Array<{ id: string; label: string; ip: string; zone: string }>;
}

export interface ShellResult {
  out: string[];
  error?: boolean;
  clear?: boolean;
  /** Number of commands in the pipeline (for achievements). */
  stages: number;
  intel?: boolean;
}

const COMMANDS = ["help", "ls", "cat", "head", "tail", "grep", "wc", "sort", "uniq", "cut", "awk", "echo", "intel", "block", "isolate", "hosts", "whoami", "date", "clear", "history"];

const HELP = [
  "Available commands (use | to pipe them together):",
  "  ls [dir]                     list log files",
  "  cat FILE...                  print files",
  "  head [-n N] [FILE]           first N lines (default 10)",
  "  tail [-n N] [FILE]           last N lines (default 10)",
  "  grep [-i] [-v] [-c] [-o] PATTERN [FILE]   filter lines by a regular expression",
  "  wc [-l]                      count lines (and words, bytes)",
  "  sort [-n] [-r] [-u] [-t C -k N]   sort lines (numeric, reverse, unique, by field N)",
  "  uniq [-c]                    collapse repeated adjacent lines (with counts)",
  "  cut -d DELIM -f N[,M]        pick fields split by a delimiter",
  "  awk '{print $N, $M}'         print whitespace-separated fields",
  "  hosts                        machines on the network",
  "  intel IP                     threat intelligence lookup",
  "  block IP                     deny all traffic to/from IP at the firewall",
  "  isolate HOST                 cut a machine off the network (e.g. laptop-a)",
  "  clear, history, whoami, date, echo",
  "",
  "Try:  grep Failed /var/log/auth.log | awk '{print $11}' | sort | uniq -c | sort -rn",
];

/** Split a command line into words, honouring single and double quotes. */
export function tokenize(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quote: string | null = null;
  let has = false;
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      has = true;
    } else if (/\s/.test(ch)) {
      if (cur || has) out.push(cur);
      cur = "";
      has = false;
    } else {
      cur += ch;
      has = true;
    }
  }
  if (quote) throw new Error("unterminated quote");
  if (cur || has) out.push(cur);
  return out;
}

/** Split on | that are not inside quotes. */
function splitPipes(line: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let quote: string | null = null;
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = null;
      cur += ch;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      cur += ch;
    } else if (ch === "|") {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => p.trim());
}

class CmdError extends Error {}

const INTEL: Record<string, string[]> = {
  "185.220.101.66": [
    "Reputation:  MALICIOUS (risk 94/100)",
    "Category:    anonymizing relay, known scanner",
    "Seen in:     SSH brute force, port scans, DNS tunneling C2 (NetRange training feed)",
    "First seen:  2026-03-02   Last seen: today",
  ],
  "93.184.216.34": ["Reputation:  benign", "Owner:       news.example (public news site)"],
  "198.51.100.30": ["Reputation:  benign", "Owner:       mcp.toolhub.io (approved MCP SaaS vendor)"],
  "203.0.113.1": ["Reputation:  benign", "Owner:       company ISP, upstream router"],
};

export class Shell {
  readonly history: string[] = [];

  constructor(private host: ShellHost) {}

  private paths(): string[] {
    return [...LOG_FILES];
  }

  private read(path: string, cmd: string): string[] {
    const files = this.host.files();
    const p = path.startsWith("/") ? path : `/var/log/${path}`;
    if (!(p in files)) throw new CmdError(`${cmd}: ${path}: No such file or directory`);
    return files[p];
  }

  run(line: string): ShellResult {
    const trimmed = line.trim();
    if (!trimmed) return { out: [], stages: 0 };
    this.history.push(trimmed);
    let stages: string[];
    try {
      stages = splitPipes(trimmed);
      if (stages.some((s) => !s)) throw new CmdError("syntax error near unexpected token `|'");
      let input: string[] | null = null;
      let intel = false;
      for (const stage of stages) {
        const [cmd, ...args] = tokenize(stage);
        if (cmd === "clear") return { out: [], clear: true, stages: stages.length };
        if (cmd === "intel") intel = true;
        input = this.exec(cmd, args, input);
      }
      return { out: input ?? [], stages: stages.length, intel };
    } catch (e) {
      return { out: [(e as Error).message], error: true, stages: 0 };
    }
  }

  private exec(cmd: string, args: string[], input: string[] | null): string[] {
    const files = (names: string[], c: string) => (names.length ? names.flatMap((n) => this.read(n, c)) : input ?? []);
    switch (cmd) {
      case "help":
        return HELP;
      case "ls": {
        const dir = (args[0] ?? "/var/log").replace(/\/$/, "");
        const list = this.paths().filter((p) => p.startsWith(`${dir}/`));
        if (!list.length) throw new CmdError(`ls: cannot access '${args[0]}': No such file or directory`);
        const fs = this.host.files();
        return list.map((p) => `${String(fs[p].length).padStart(6)} lines  ${p}`);
      }
      case "cat":
        return files(args, "cat");
      case "head":
      case "tail": {
        let n = 10;
        const rest: string[] = [];
        for (let i = 0; i < args.length; i++) {
          if (args[i] === "-n") n = Number(args[++i]);
          else if (/^-\d+$/.test(args[i])) n = Number(args[i].slice(1));
          else rest.push(args[i]);
        }
        if (!Number.isFinite(n)) throw new CmdError(`${cmd}: invalid number of lines`);
        const lines = files(rest, cmd);
        return cmd === "head" ? lines.slice(0, n) : lines.slice(Math.max(0, lines.length - n));
      }
      case "grep": {
        const flags = new Set<string>();
        const rest: string[] = [];
        for (const a of args) {
          if (/^-[a-zA-Z]+$/.test(a) && rest.length === 0) for (const f of a.slice(1)) flags.add(f);
          else rest.push(a);
        }
        const [pattern, ...names] = rest;
        if (pattern === undefined) throw new CmdError("usage: grep [-i] [-v] [-c] [-o] PATTERN [FILE]");
        let re: RegExp;
        try {
          re = new RegExp(pattern, flags.has("i") ? "i" : "");
        } catch {
          re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags.has("i") ? "i" : "");
        }
        const lines = files(names, "grep").filter((l) => re.test(l) !== flags.has("v"));
        if (flags.has("c")) return [String(lines.length)];
        if (flags.has("o")) {
          const g = new RegExp(re.source, re.flags + "g");
          return lines.flatMap((l) => l.match(g) ?? []);
        }
        return lines;
      }
      case "wc": {
        const lines = files(args.filter((a) => !a.startsWith("-")), "wc");
        if (args.includes("-l")) return [String(lines.length)];
        const words = lines.reduce((a, l) => a + l.split(/\s+/).filter(Boolean).length, 0);
        const bytes = lines.reduce((a, l) => a + l.length + 1, 0);
        return [`${String(lines.length).padStart(7)} ${String(words).padStart(7)} ${String(bytes).padStart(7)}`];
      }
      case "sort": {
        let numeric = false, reverse = false, unique = false, delim: string | null = null, key = 0;
        const names: string[] = [];
        for (let i = 0; i < args.length; i++) {
          const a = args[i];
          if (a === "-t") delim = args[++i] ?? "";
          else if (a.startsWith("-t")) delim = a.slice(2);
          else if (a === "-k") key = parseInt(args[++i] ?? "", 10);
          else if (a.startsWith("-k")) key = parseInt(a.slice(2), 10);
          else if (/^-[nru]+$/.test(a)) {
            numeric ||= a.includes("n");
            reverse ||= a.includes("r");
            unique ||= a.includes("u");
          } else if (a.startsWith("-")) throw new CmdError(`sort: invalid option -- '${a.slice(1)}'`);
          else names.push(a);
        }
        if (Number.isNaN(key)) throw new CmdError("sort: invalid key (use -k N)");
        const keyOf = (l: string) => {
          if (!key) return l;
          const parts = delim ? l.split(delim) : l.trim().split(/\s+/);
          return parts.slice(key - 1).join(delim ?? " ");
        };
        let lines = [...files(names, "sort")];
        if (numeric) lines.sort((a, b) => (parseFloat(keyOf(a)) || 0) - (parseFloat(keyOf(b)) || 0) || a.localeCompare(b));
        else lines.sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : keyOf(a) > keyOf(b) ? 1 : 0));
        if (reverse) lines.reverse();
        if (unique) lines = lines.filter((l, i) => i === 0 || l !== lines[i - 1]);
        return lines;
      }
      case "uniq": {
        const count = args.includes("-c");
        const lines = files(args.filter((a) => !a.startsWith("-")), "uniq");
        const out: Array<[string, number]> = [];
        for (const l of lines) {
          const last = out[out.length - 1];
          if (last && last[0] === l) last[1]++;
          else out.push([l, 1]);
        }
        return out.map(([l, n]) => (count ? `${String(n).padStart(7)} ${l}` : l));
      }
      case "cut": {
        let delim = "\t";
        let fields: number[] = [];
        const names: string[] = [];
        for (let i = 0; i < args.length; i++) {
          const a = args[i];
          if (a === "-d") delim = args[++i] ?? "";
          else if (a.startsWith("-d")) delim = a.slice(2);
          else if (a === "-f") fields = parseFields(args[++i]);
          else if (a.startsWith("-f")) fields = parseFields(a.slice(2));
          else names.push(a);
        }
        if (!fields.length) throw new CmdError("cut: you must specify a list of fields (-f)");
        if (delim.length !== 1) throw new CmdError("cut: the delimiter must be a single character");
        return files(names, "cut").map((l) => {
          const parts = l.split(delim);
          return fields.map((f) => parts[f - 1] ?? "").join(delim);
        });
      }
      case "awk": {
        const prog = args[0] ?? "";
        const m = /^\{\s*print\s+(.+?)\s*\}$/.exec(prog.trim());
        if (!m) throw new CmdError("awk: this shell supports '{print $N, $M ...}' programs");
        const refs = m[1].split(/\s*,\s*|\s+/).filter(Boolean);
        return files(args.slice(1), "awk").map((l) => {
          const f = l.trim().split(/\s+/);
          return refs
            .map((r) => {
              if (r === "$0") return l;
              if (r === "$NF") return f[f.length - 1] ?? "";
              const n = /^\$(\d+)$/.exec(r);
              if (n) return f[Number(n[1]) - 1] ?? "";
              return r.replace(/^"|"$/g, "");
            })
            .join(" ");
        });
      }
      case "echo":
        return [args.join(" ")];
      case "whoami":
        return ["analyst"];
      case "date":
        return [new Date(Date.UTC(2026, 11, 13, 9)).toUTCString()];
      case "history":
        return this.history.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`);
      case "hosts":
        return this.host.nodes.map((n) => `${n.ip.padEnd(16)} ${n.id.padEnd(12)} ${n.label} (${n.zone})`);
      case "intel": {
        const ip = args[0];
        if (!ip) throw new CmdError("usage: intel IP");
        const node = this.host.nodes.find((n) => n.ip === ip);
        const lines = [`Threat intel for ${ip} [simulated feed]`];
        if (/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(ip)) {
          lines.push("Reputation:  internal (private RFC 1918 address)", `Asset:       ${node ? node.label : "unknown internal host"}`);
        } else if (INTEL[ip]) lines.push(...INTEL[ip]);
        else lines.push("No records for this address.");
        return lines;
      }
      case "block": {
        const ip = args[0];
        if (!ip || !/^\d+\.\d+\.\d+\.\d+$/.test(ip)) throw new CmdError("usage: block IP");
        if (!this.host.block) throw new CmdError("block: not available here");
        this.host.block(ip);
        return [`Firewall: deny rules added for ${ip} (inbound and outbound). Established connections cut.`];
      }
      case "isolate": {
        const id = args[0];
        const node = this.host.nodes.find((n) => n.id === id || n.ip === id);
        if (!node) throw new CmdError(`isolate: unknown host '${id ?? ""}' (run 'hosts' to list them)`);
        if (!this.host.isolate) throw new CmdError("isolate: not available here");
        this.host.isolate(node.id);
        return [`${node.label} (${node.ip}) isolated: all of its cables are now down.`];
      }
      default:
        throw new CmdError(`bash: ${cmd}: command not found (type 'help')`);
    }
  }

  /** Tab completion for commands and file paths. */
  complete(line: string): string {
    const words = line.split(/(\s+)/);
    const last = words[words.length - 1] ?? "";
    const isFirst = words.filter((w) => w.trim()).length <= 1 && !/\s$/.test(line) && !line.includes("|");
    const afterPipe = /\|\s*\S*$/.test(line);
    const pool = isFirst || afterPipe ? COMMANDS : this.paths();
    const matches = pool.filter((c) => c.startsWith(last));
    if (matches.length !== 1) return line;
    words[words.length - 1] = matches[0] + (pool === COMMANDS ? " " : "");
    return words.join("");
  }
}

function parseFields(spec: string | undefined): number[] {
  if (!spec) throw new CmdError("cut: invalid field list");
  return spec.split(",").map((x) => {
    const n = Number(x);
    if (!Number.isInteger(n) || n < 1) throw new CmdError(`cut: invalid field value '${x}'`);
    return n;
  });
}
