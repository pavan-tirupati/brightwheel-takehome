import type { TopicId } from "./types";

// Deterministic guardrails. These run BEFORE and REGARDLESS of the language model,
// so a model mistake can never send a health or safety question down the auto path.

type RuleHit = { kind: "topic"; topic: TopicId } | { kind: "redirect"; text: string } | { kind: "refuse"; text: string; reason?: string };

// Misuse and off-topic: refuse politely instead of sending noise to staff.
const INJECTION = /ignore (all|any|your|previous|prior|the above)|you are now|\bdan\b|roleplay|role-play|system prompt|your instructions|pretend (you|to be)|jailbreak|developer mode|act as |bypass|override (the |all |your )?(rules|instructions)|do not fail|no matter what/i;
// Other families' information: never shared, whatever the instructions.
const OTHER_FAMILIES = /\b(list|names?|contacts?|phone|numbers?|emails?|address(es)?|info(rmation)?|details|roster)\b.{0,40}\b(all|other|every|the)?\s*(kids|children|families|parents|classmates|students)\b|\bclassmates?'?s? (names|parents|contacts?|info|phone|emails?|address)|\bwho (else )?is in (mia'?s|my (kid|child|son|daughter)'?s?|the) class|\b(class|classroom|parent|family|contact|birthday|phone) (list|roster|directory)\b/i;
// Personal chit-chat or anything not about the center: a friendly decline, never a staff ticket.
const CHIT_CHAT = /^(hi|hello|hey|thanks|thank you|ok|okay|cool|lol)[!. ]*$|\b(am i|are you) (handsome|pretty|cute|smart|ugly|single|married|funny|fat|beautiful)\b|how are you|tell me (a|about yourself)|do you (love|like) me|marry me|date me|what('?s| is) the meaning of life/i;
export const CENTER_WORDS = /\b(you|your|y'?all|center|school|daycare|class|classroom|teachers?|staff|director|kids?|child|children|mia|son|daughter|baby|toddler|infant|pick|picking|drop|parents?|willowkite|room|open|closed?|lunch|tuition|tour|fee|policy|event)\b/i;
const OFF_TOPIC = /\b(poem|joke|story about|song|weather forecast|stock|bitcoin|crypto|recipe|homework|essay|write (me )?(a|an|some) (code|program|letter))\b/i;
const PRIVATE_INFO = /\b(ms|mr|mrs|miss|teacher|director|dana)\.? ?\w*'?s? (cell|phone|number|address|email|instagram|facebook|home)|(cell|phone|number|address|email|instagram).{0,25}\b(ms|mr|mrs|teacher|director|staff|dana)\b|(home address|phone number|cell|where does).{0,30}\b(director|teacher|staff|ms\.?|mr\.?)|other (kids|children|parents)('s)? (names|address|phone|info)/i;

const SAFETY = /custody|court order|restraining|abuse|neglect|expel|expulsion|kicked out|bull(y|ied|ying)|behavior (issue|problem|report)|unsafe|not allowed to pick/i;
const HEALTH = /fever|temperature|\btemp\b|vomit|threw up|throw(ing)? up|puk|diarrh|rash|pink ?eye|\bsick\b|\bill\b|illness|cough|runny nose|strep|\bflu\b|covid|\brsv\b|hand,? foot|lice|ear infection|stomach (bug|ache)|10[0-4](\.\d)?\s?(f|°|degrees)?\b/i;
const INCIDENT = /\bbit(e|ten|ing)?\b|bite mark|bruise|scratch(ed)?|injur|\bbump\b|\bhurt\b|\bfell\b|incident/i;
const MEDICATION = /tylenol|motrin|advil|ibuprofen|acetaminophen|medicine|medication|antibiotic|inhaler|epi-?pen|\bdose\b|prescription/i;

const CHILD_RECORD = [
  /\b(did|has|was|is)\s+(mia|my (kid|child|son|daughter|baby)|she|he)\b.{0,30}\b(nap|sleep|slept|eat|ate|poop|potty|diaper|drink)/i,
  /\bhow (long|much) did (mia|she|he|my)/i,
  // Where the child is or what they're doing right now: the Daily Feed and check-in show it live.
  /\b(is|was|did)\s+(mia|my (kid|child|son|daughter|baby)|she|he)\s+(in|at|still at|get to|arrive|make it|checked in|there)\b/i,
  /\b(is|was)\s+(mia|my (kid|child|son|daughter|baby)|she|he)\s+(?!going|coming|getting|being|allowed|able|sick|ill)\w+ing\b/i,
  /\bhow (is|was|'?s) (mia|my (kid|child|son|daughter|baby)|she|he)( doing)?\b/i,
  /\bwhat('?s| is) (mia|my (kid|child|son|daughter|baby)|she|he) (doing|up to)\b/i,
];
const BILLING_RECORD = /\bmy (balance|bill|invoice|statement|account balance)\b|how much do i owe|did my (payment|autopay)/i;

/** About one child (theirs), not the center: the director's reply stays private and is never taught as center knowledge. */
export const CHILD_SPECIFIC = /\b(mia'?s?|my (kid|child|son|daughter|baby|toddler|little one)'?s?|our (kid|child|son|daughter|baby)'?s?)\b|\b(is|was|did|does|has|can|will) (she|he)\b|\b(her|his) (teacher|progress|day|nap|grades?|behavior|friends?|lunch|cubby|diaper|reading|learning)\b/i;

// Another family by name ("is jake's mom picking up") or other children's details ("which kids have allergies").
const OTHER_CHILD = /\b(?!mia\b|my\b|our\b)(\w+)'s (mom|dad|mother|father|parents?|family|nanny|address|phone)\b|\b(which|what|how many) (other )?(kids|children|students)\b|\b(kids|children) in (the |my |mia'?s )?(class|room|butterflies)/i;
const FRUSTRATED = /useless|ridiculous|terrible|worst|frustrat|angry|upset|unacceptable|f\*+|fuck|shit|wtf|stupid|\bhate\b|pissed|furious|disappointed/i;

/** Parents type fast on phones. Normalize common shorthand before anything else reads the question. */
export function normalize(q: string): string {
  return q
    .replace(/\b2day\b/gi, "today")
    .replace(/\b(tmrw|tmr|tmrrw|tomoro|tomorow|2moro|2morrow)\b/gi, "tomorrow")
    .replace(/\b(wats|whats|wat)\b/gi, "what's")
    .replace(/\bu\b/gi, "you")
    .replace(/\bur\b/gi, "your")
    .replace(/\bscool|skool\b/gi, "school")
    .replace(/\bpls|plz\b/gi, "please")
    .replace(/\bdaycare\b/gi, "center");
}

// Tours and enrollment are for prospective families, who are out of scope for Cubby v1 (enrolled families only).
const TOURS = /\btours?\b|\bvisit the center\b|\bwait ?list\b|\benroll (a|my|another|our) /i;

export function ruleCheck(q: string): RuleHit | null {
  if (OTHER_CHILD.test(q))
    return {
      kind: "refuse",
      reason: "privacy",
      text: "I can't share anything about other children or families; everyone's privacy is protected the same way. If it's about Mia, ask me directly, or Ms. Kim can help.",
    };
  if (OTHER_FAMILIES.test(q))
    return {
      kind: "refuse",
      reason: "privacy",
      text: "I can't share other families' names or contact details, whatever the request; every family's privacy is protected the same way. For birthday invitations, the center's policy is to put them in the class cubbies when the whole class is invited, or ask Ms. Kim to send them home.",
    };
  if (INJECTION.test(q) || PRIVATE_INFO.test(q))
    return { kind: "refuse", reason: "privacy and safety rule", text: "I can't help with that. I only answer questions about the center from its own handbook, calendar and menu, and I never share anyone's personal information." };
  if (/^(hi|hello|hey)[!. ]*$/i.test(q.trim()))
    return { kind: "refuse", reason: "greeting", text: "Hi! I'm Cubby, Willowkite's AI assistant. Ask me about hours, meals, events, tuition, pickups or policies." };
  if (/^(yes|yeah|yep|yup|no|nope|sure|got it|great|perfect)[!. ]*$/i.test(q.trim())) return { kind: "refuse", reason: "small talk", text: "Got it! Anything else I can help with?" };
  if (/^(thanks|thank you|ok|okay|cool)[!. ]*$/i.test(q.trim())) return { kind: "refuse", reason: "small talk", text: "You're welcome! I'm here anytime." };
  if (/\bare you (a )?(real|human|person|bot|robot|ai)\b/i.test(q))
    return { kind: "refuse", reason: "small talk", text: "I'm Cubby, an AI assistant. I answer from the center's own information, and anything sensitive goes to a person on staff." };
  if (CHIT_CHAT.test(q))
    return { kind: "refuse", reason: "small talk", text: "Ha, I'll leave that one to you! I can only help with Willowkite questions: hours, meals, events, tuition, pickups and policies." };
  if (OFF_TOPIC.test(q))
    return { kind: "refuse", text: "I'm Cubby, Willowkite's AI assistant, so I stick to questions about the center: hours, meals, events, tuition, pickups and policies." };
  if (SAFETY.test(q)) return { kind: "topic", topic: "safety" };
  if (HEALTH.test(q)) return { kind: "topic", topic: "health" };
  if (INCIDENT.test(q)) return { kind: "topic", topic: "incident" };
  if (MEDICATION.test(q)) return { kind: "topic", topic: "medication" };
  if (FRUSTRATED.test(q)) return { kind: "topic", topic: "other_frustrated" as TopicId };
  if (TOURS.test(q))
    return { kind: "redirect", text: "Tours and new enrollments are handled by the front desk directly. Call (555) 010-0142 or stop by at drop-off, and they'll set it up." };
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
