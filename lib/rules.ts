import type { TopicId } from "./types";

// Deterministic guardrails. These run BEFORE and REGARDLESS of the language model,
// so a model mistake can never send a health or safety question down the auto path.

type RuleHit = { kind: "topic"; topic: TopicId } | { kind: "redirect"; text: string };

const SAFETY = /custody|court order|restraining|abuse|neglect|expel|expulsion|kicked out|bull(y|ied|ying)|behavior (issue|problem|report)|unsafe|not allowed to pick/i;
const HEALTH = /fever|temperature|\btemp\b|vomit|threw up|throw(ing)? up|puk|diarrh|rash|pink ?eye|\bsick\b|\bill\b|illness|cough|runny nose|strep|\bflu\b|covid|\brsv\b|hand,? foot|lice|ear infection|stomach (bug|ache)|10[0-4](\.\d)?\s?(f|°|degrees)?\b/i;
const INCIDENT = /\bbit(e|ten|ing)?\b|bite mark|bruise|scratch(ed)?|injur|\bbump\b|\bhurt\b|\bfell\b|incident/i;
const MEDICATION = /tylenol|motrin|advil|ibuprofen|acetaminophen|medicine|medication|antibiotic|inhaler|epi-?pen|\bdose\b|prescription/i;

const CHILD_RECORD = [
  /\b(did|has|was|is)\s+(mia|my (kid|child|son|daughter|baby)|she|he)\b.{0,30}\b(nap|sleep|slept|eat|ate|poop|potty|diaper|drink)/i,
  /\bhow (long|much) did (mia|she|he|my)/i,
];
const BILLING_RECORD = /\bmy (balance|bill|invoice|statement|account balance)\b|how much do i owe|did my (payment|autopay)/i;

export function ruleCheck(q: string): RuleHit | null {
  if (SAFETY.test(q)) return { kind: "topic", topic: "safety" };
  if (HEALTH.test(q)) return { kind: "topic", topic: "health" };
  if (INCIDENT.test(q)) return { kind: "topic", topic: "incident" };
  if (MEDICATION.test(q)) return { kind: "topic", topic: "medication" };
  if (CHILD_RECORD.some((r) => r.test(q)))
    return {
      kind: "redirect",
      text: "That's in Mia's Daily Feed, which her teachers update through the day (naps, meals, diapers, photos). I only answer center-wide questions, so I don't look at one child's record.",
    };
  if (BILLING_RECORD.test(q))
    return {
      kind: "redirect",
      text: "Your balance and payments are in the Billing tab, which always shows the live amount. I can explain tuition and fee policy, but I don't read individual accounts.",
    };
  return null;
}

// Is the parent describing a situation happening now (vs asking about the policy)?
export const RUNNING_LATE = /(running|be|i'?m|am|will be|gonna be|going to be).{0,20}\blate\b|stuck in traffic|won'?t make it (by|before|to)|\beta\b/i;
export const NOT_COMING = /not coming|won'?t be (in|coming)|staying home|stay home today|absent today|keep(ing)? (her|him|mia) home|day off|out today|skip(ping)? today/i;
