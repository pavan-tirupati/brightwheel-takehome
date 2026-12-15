export type TopicId =
  | "hours_holidays"
  | "meals"
  | "events"
  | "tours"
  | "late_pickup"
  | "absence"
  | "tuition"
  | "enrollment"
  | "pickup_auth"
  | "health"
  | "medication"
  | "incident"
  | "safety"
  | "other";

export type Mode = "auto" | "draft" | "human";

export interface Topic {
  id: TopicId;
  label: string;
  hint: string;
  /** Locked topics cannot be set to Auto: health and safety always reach a person. */
  locked?: boolean;
}

export interface Entry {
  id: string;
  topic: TopicId;
  title: string;
  body: string;
  source: string; // e.g. "Handbook 5.3", "2026-27 calendar"
  updatedAt: string; // ISO
  updatedBy: string;
  fields?: Record<string, number>; // structured numbers the policy logic uses
  facts?: Record<string, string>; // key facts shown as an answer card
  date?: string; // YYYY-MM-DD for dated items (events), drives suggestions
}

export interface Verdict {
  label: string; // "Open", "Closed", "Yes", "Fee $25"...
  tone: "good" | "bad" | "warn" | "info";
  detail?: string; // e.g. "Regular hours, 7:00 AM to 6:00 PM"
}

export interface Card {
  title: string;
  verdict?: Verdict;
  rows: [string, string][] | string[];
}

export interface SourceRef {
  id: string;
  title: string;
  source: string;
  updatedAt: string;
}

export type MsgRole = "parent" | "ai" | "staff" | "system";

export interface Message {
  id: string;
  role: MsgRole;
  text: string;
  at: string;
  sources?: SourceRef[];
  /** What happened to this question; drives the status line under an AI message. */
  status?: "answered" | "pending_review" | "escalated" | "urgent" | "gap" | "redirect" | "notified" | "refused";
  card?: Card;
  /** Show the card behind a "See full policy" toggle (reference material, not the answer). */
  cardCollapsed?: boolean;
  /** Small print under the answer. */
  footnote?: string;
  feedback?: "up" | "down";
  /** The question this message answers (for feedback). */
  question?: string;
  logId?: string;
  /** A guided follow-up the parent can complete inline. */
  flow?: "health" | "late" | "absence" | "add_pickup" | "check";
  flowDone?: boolean;
  itemId?: string;
}

export type ItemKind = "urgent" | "draft" | "gap" | "handoff" | "approval";

export interface InboxItem {
  id: string;
  kind: ItemKind;
  topic: TopicId;
  question: string;
  details?: string;
  draft?: string;
  sources?: SourceRef[];
  createdAt: string;
  resolvedAt?: string;
  resolution?: string;
  taught?: boolean;
  /** For approval items: the request to approve. */
  pickupRequest?: { name: string; relation: string; scope: "today" | "permanent" };
  /** The parent demo session, so the director reply lands in that parent chat. */
  sid?: string;
  /** Demo tester number for that session, so the director can tell testers apart. */
  tester?: number;
  /** About one child: reply goes only to that parent, never into center knowledge. */
  childSpecific?: boolean;
}

export interface PickupPerson {
  name: string;
  relation: string;
  aliases: string[];
  /** YYYY-MM-DD center date for one-day additions. */
  onlyOn?: string;
}

export type Outcome =
  | "auto_answered"
  | "drafted"
  | "escalated_urgent"
  | "handed_off"
  | "gap"
  | "redirected"
  | "classroom_notified"
  | "refused";

/** How the answer was produced. */
export type Path = "rule" | "data" | "llm" | "fallback";

export interface LogEntry {
  id: string;
  at: string;
  question: string;
  topic: TopicId;
  outcome: Outcome;
  path: Path;
  latencyMs: number;
  sourceIds: string[];
  feedback?: "up" | "down";
  /** Why a question was declined (privacy, small talk, off-topic). */
  reason?: string;
  sid?: string;
  tester?: number;
}

export interface ClassroomNote {
  id: string;
  at: string;
  classroom: string;
  text: string;
}

export interface State {
  version: number;
  knowledge: Entry[];
  modes: Record<TopicId, Mode>;
  messages: Message[];
  items: InboxItem[];
  log: LogEntry[];
  classroom: ClassroomNote[];
  pickupList?: PickupPerson[];
  /** The director's own target for replying to urgent messages, in minutes. */
  urgentTargetMin?: number;
  /** Demo only: browser session -> tester number. */
  testers?: Record<string, number>;
}
