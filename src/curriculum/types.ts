// Course content types. Text supports light inline markup:
//   **bold**, `code`, and [[glossary term]] or [[glossary-key|shown text]].

export type DiagramId =
  | "network-basic"
  | "lan-vs-internet"
  | "ip-anatomy"
  | "company-map"
  | "packet-layers"
  | "latency-bandwidth"
  | "rtt"
  | "hops-ttl"
  | "ports"
  | "page-load";

export type Block =
  | { kind: "p"; text: string }
  | { kind: "list"; items: string[]; ordered?: boolean }
  | { kind: "callout"; tone: "analogy" | "tip" | "warn" | "real"; title?: string; text: string }
  | { kind: "diagram"; id: DiagramId; caption: string }
  | { kind: "code"; text: string }
  | { kind: "table"; head: string[]; rows: string[][] };

export interface Section {
  heading: string;
  blocks: Block[];
}

export type LabTool = "ping" | "browse" | "port" | "cable";

export interface LabStepText {
  text: string;
  hint: string;
}

export interface LabSpec {
  intro: string;
  tools: LabTool[];
  /** Default "from" machine and ping target. */
  from?: string;
  to?: string;
  url?: string;
  /** Machines the learner may run tools from. Defaults to the office laptops. */
  fromChoices?: string[];
  speed: number;
  steps: LabStepText[];
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface Lesson {
  id: string;
  number: number;
  title: string;
  minutes: number;
  summary: string;
  objectives: string[];
  sections: Section[];
  lab: LabSpec;
  quiz: QuizQuestion[];
  takeaways: string[];
  terms: string[];
}

export interface Track {
  id: string;
  number: number;
  title: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  summary: string;
  lessons: Lesson[];
  /** Lessons planned but not written yet (shown locked). */
  planned?: string[];
}
