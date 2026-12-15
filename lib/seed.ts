import type { Entry, Mode, State, Topic, TopicId } from "./types";

// Everything here is fictional: the center, people, prices and policies.
// Policies are modeled on common patterns in public handbooks (see ASSUMPTIONS.md).

export const CENTER = {
  name: "Sunnybrook Early Learning",
  director: "Dana Reyes",
  directorTitle: "Director",
  phone: "(555) 010-0142",
  timezone: "America/Chicago",
};

// The system can't verify that info is true, only how long since a person confirmed it.
// Each kind of source has its own freshness expectation. Time-sensitive ones (menu, calendar, events)
// get a quiet note for parents when overdue; handbook policy only nudges the director.
export function freshness(e: { id: string; topic: string }): { days: number; label: string; timeSensitive: boolean } {
  if (e.id === "menu") return { days: 7, label: "this week", timeSensitive: true };
  if (e.id === "calendar" || e.id === "weather" || e.topic === "events") return { days: 30, label: "this month", timeSensitive: true };
  return { days: 365, label: "this year", timeSensitive: false };
}
export function daysSince(iso: string, now = new Date()): number {
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000);
}

// The assistant's name and label: one place to change it.
export const ASSISTANT = {
  name: "Cubby",
  label: "AI assistant",
};

export const FAMILY = {
  parent: "Jordan",
  child: "Mia",
  classroom: "Butterflies (Pre-K)",
  teacher: "Ms. Kim",
  // From the family's enrollment record (fictional). Staff still check photo ID at the door.
  authorizedPickup: [
    { name: "Rosa Lee", relation: "grandmother", aliases: ["rosa", "grandma", "grandmother", "nana"] },
    { name: "Sam Patel", relation: "uncle", aliases: ["sam", "uncle"] },
  ],
};

export const TOPICS: Topic[] = [
  { id: "hours_holidays", label: "Hours, holidays & closures", hint: "Calendar facts" },
  { id: "meals", label: "Meals, menu & forgot lunch", hint: "Menu is data, food rules are policy" },
  { id: "events", label: "Events, field trips & picture day", hint: "When, cost, permission slip" },
  { id: "tours", label: "Tours & visits", hint: "Conversion moment" },
  { id: "late_pickup", label: "Running late (pickup)", hint: "Answers fee + tells the classroom your ETA" },
  { id: "absence", label: "Not coming today", hint: "Tells the classroom" },
  { id: "tuition", label: "Tuition & fees", hint: "A wrong number becomes a billing dispute" },
  { id: "enrollment", label: "Schedule change & withdrawal", hint: "Touches the contract" },
  { id: "pickup_auth", label: "Someone else picking up", hint: "Auto only if the person is on the child's pickup list (ID checked at the door); anyone else goes to a person" },
  { id: "health", label: "Illness & fever", hint: "AI quotes policy, a person decides", locked: true },
  { id: "medication", label: "Medication", hint: "Needs a signed form and a person", locked: true },
  { id: "incident", label: "Injuries, bites & incidents", hint: "Emotional and involves other children", locked: true },
  { id: "safety", label: "Custody, behavior & concerns", hint: "Legal and safety: no AI answer", locked: true },
];

export const DEFAULT_MODES: Record<TopicId, Mode> = {
  hours_holidays: "auto",
  meals: "auto",
  events: "auto",
  tours: "auto",
  late_pickup: "auto",
  absence: "auto",
  tuition: "draft",
  enrollment: "draft",
  pickup_auth: "auto",
  health: "human",
  medication: "human",
  incident: "human",
  safety: "human",
  other: "human",
};

const T = "2026-12-01T15:00:00.000Z";
const by = "Dana Reyes";

export const SEED_KNOWLEDGE: Entry[] = [
  {
    id: "hours",
    topic: "hours_holidays",
    title: "Regular hours and drop-off",
    body: "Open Monday to Friday, 7:00 AM to 6:00 PM. Please drop off by 9:30 AM so your child is there for morning circle. Report absences or late arrivals in the app by 9:00 AM.",
    source: "Family Handbook 2.1",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "calendar",
    topic: "hours_holidays",
    title: "2026-27 holiday and closure calendar",
    body: [
      "Wed Nov 11, 2026 (Veterans Day): OPEN, regular hours.",
      "Thu Nov 26 and Fri Nov 27, 2026 (Thanksgiving): CLOSED.",
      "Thu Dec 24, 2026 (Christmas Eve): open, early close at 1:00 PM.",
      "Fri Dec 25, 2026 (Christmas Day): CLOSED.",
      "Thu Dec 31, 2026 (New Year's Eve): open, early close at 3:00 PM.",
      "Fri Jan 1, 2027 (New Year's Day): CLOSED.",
      "Mon Jan 18, 2027 (Martin Luther King Jr. Day): CLOSED.",
      "Mon Feb 15, 2027 (Presidents Day): CLOSED for staff training.",
      "Mon May 31, 2027 (Memorial Day): CLOSED.",
      "Tuition is not prorated for holiday closures.",
    ].join("\n"),
    source: "2026-27 Center Calendar",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "weather",
    topic: "hours_holidays",
    title: "Weather and emergency closures",
    body: "We follow Riverbend Unified School District weather closures. If the district closes or delays for weather, we post an announcement in the app by 6:00 AM.",
    source: "Family Handbook 2.4",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "meals",
    topic: "meals",
    title: "Meals and forgot lunch",
    body: "Breakfast (served until 8:30 AM), lunch and afternoon snack are included in tuition. If you forgot to pack lunch, no problem: your child gets the center lunch at no extra charge, nothing to do. Food from home must be store-bought or labeled with your child's name and date. Allergies need a doctor-signed allergy plan on file, and the kitchen is nut-free.",
    source: "Family Handbook 4.2",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "menu",
    topic: "meals",
    title: "Lunch menu, week of Dec 14, 2026",
    body: [
      "Mon Dec 14: turkey and cheese wraps, cucumber slices, apples, milk.",
      "Tue Dec 15: whole wheat mac and cheese, green beans, pears, milk.",
      "Wed Dec 16: chicken and rice bowl, steamed carrots, oranges, milk.",
      "Thu Dec 17: bean and cheese quesadillas, corn, bananas, milk.",
      "Fri Dec 18: veggie pizza, side salad, strawberries, milk.",
      "Vegetarian swap available every day on request.",
    ].join("\n"),
    source: "Weekly menu (kitchen)",
    updatedAt: "2026-12-11T20:00:00.000Z",
    updatedBy: "Kitchen",
  },
  {
    id: "petting_zoo",
    topic: "events",
    title: "Petting zoo visit",
    body: "Fri Dec 18, 2026, 10:00 to 11:30 AM on the playground, all classrooms. Free. Permission slip required because of animal contact, due Wed Dec 16 in the Forms tab. Children without a slip, or with animal allergies, join an indoor craft instead.",
    source: "Events calendar",
    updatedAt: "2026-12-08T15:00:00.000Z",
    updatedBy: by,
    date: "2026-12-18",
    facts: { When: "Fri Dec 18, 10:00 to 11:30 AM", Where: "Playground, all classrooms", Cost: "Free", "Permission slip": "Required, due Wed Dec 16 (Forms tab)", "If no slip": "Indoor craft instead" },
  },
  {
    id: "gym_bus",
    topic: "events",
    title: "Gym bus (mobile gym class)",
    body: "The mobile gym bus visits every Tuesday at 10:00 AM for Toddler, Preschool and Pre-K rooms. Optional add-on at $12 per month, billed with tuition. Sign up with the gym bus permission slip in the Forms tab; it covers the whole school year.",
    source: "Events calendar",
    updatedAt: T,
    updatedBy: by,
    facts: { When: "Every Tuesday, 10:00 AM", Who: "Toddler, Preschool and Pre-K", Cost: "$12 per month add-on, billed with tuition", "Permission slip": "Yes, one slip covers the school year" },
  },
  {
    id: "picture_day",
    topic: "events",
    title: "Winter picture day",
    body: "Thu Jan 14, 2027, morning, all classrooms. No cost to participate. Photo packages start at $25 and are ordered online from the photographer after picture day. No permission slip needed. Retake day is Thu Jan 28.",
    source: "Events calendar",
    updatedAt: "2026-10-29T15:00:00.000Z", // deliberately overdue: shows the freshness nudge in the demo
    updatedBy: by,
    date: "2027-01-14",
    facts: { When: "Thu Jan 14, 2027, morning", Cost: "Free to take part; packages from $25", "Permission slip": "Not needed", Retakes: "Thu Jan 28" },
  },
  {
    id: "singalong",
    topic: "events",
    title: "Family holiday sing-along",
    body: "Wed Dec 23, 2026, 4:30 to 5:15 PM in the big room. Families welcome, free, no RSVP needed.",
    source: "Events calendar",
    updatedAt: T,
    updatedBy: by,
    date: "2026-12-23",
    facts: { When: "Wed Dec 23, 4:30 to 5:15 PM", Where: "Big room", Cost: "Free, no RSVP" },
  },
  {
    id: "birthdays",
    topic: "events",
    title: "Birthdays and invitations",
    body: "Birthdays are celebrated at afternoon snack. You can send store-bought treats (nut-free) by arrangement with your teacher. Party invitations can go in the class cubbies only if the whole class is invited; otherwise please mail them. To protect every family's privacy, the center doesn't share class lists or contact details.",
    source: "Family Handbook 4.5",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "tours",
    topic: "tours",
    title: "Tours",
    body: "Tours run Tuesdays and Thursdays at 9:30 AM and 3:30 PM and take about 30 minutes. To book, tell us which slot works and the director confirms in the app. Current families can bring a friend; siblings of enrolled children get priority on the waitlist.",
    source: "Enrollment guide",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "late_pickup",
    topic: "late_pickup",
    title: "Late pickup",
    body: "We close at 6:00 PM. Pickup after 6:00 PM is a $15 late fee, plus $1 per minute after 6:15 PM, billed to your account. Please let us know as soon as you know you will be late so a teacher stays with your child. If we have not heard from you by 6:30 PM, we start calling your emergency contacts.",
    source: "Family Handbook 5.3",
    updatedAt: T,
    updatedBy: by,
    fields: { closeMinutes: 18 * 60, baseFee: 15, perMinuteAfter: 18 * 60 + 15, perMinute: 1, contactBy: 18 * 60 + 30 },
  },
  {
    id: "absence",
    topic: "absence",
    title: "Absences",
    body: "Please tell us by 9:00 AM if your child will be absent or arrive late. Tuition is not reduced for absences. If your child is out sick, tell us the symptoms so we can follow our illness policy.",
    source: "Family Handbook 3.1",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "tuition",
    topic: "tuition",
    title: "2026-27 tuition (full time, monthly)",
    body: [
      "Infants (6 weeks to 17 months): $1,650 per month.",
      "Toddlers (18 months to 2 years): $1,450 per month.",
      "Preschool (3 years): $1,300 per month.",
      "Pre-K (4 to 5 years): $1,200 per month.",
      "Annual registration fee: $150. Sibling discount: 10% off the older child's tuition.",
      "Tuition is due on the 1st by autopay; a $25 late fee applies after the 5th.",
    ].join("\n"),
    source: "Tuition sheet 2026-27",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "withdrawal",
    topic: "enrollment",
    title: "Schedule changes and withdrawal",
    body: "Schedule changes (for example full time to part time) need 30 days written notice and depend on classroom space. Withdrawal needs 30 days written notice; tuition is due for the notice period. Submit both through the director.",
    source: "Family Handbook 1.6",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "pickup_auth",
    topic: "pickup_auth",
    title: "Who can pick up",
    body: "We release children only to adults on your authorized pickup list, with photo ID. To add someone for today, message the center before pickup with their full name; a staff member confirms and checks ID at the door. We cannot release a child based on a phone call alone.",
    source: "Family Handbook 5.1",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "illness",
    topic: "health",
    title: "Illness policy",
    body: "Please keep your child home with: a temperature of 100.4 F or higher; vomiting or diarrhea in the last 24 hours; an undiagnosed rash; pink eye until treated; or less than 24 hours on antibiotics. Children may return after 24 hours fever-free without fever-reducing medicine (fever reducers can hide a fever until they wear off). If your child gets sick at the center, we call you and ask for pickup within 1 hour. We may ask for a doctor's note.",
    source: "Family Handbook 6.1",
    updatedAt: T,
    updatedBy: by,
    fields: { returnHours: 24 },
  },
  {
    id: "medication",
    topic: "medication",
    title: "Medication",
    body: "Staff can give medication only with a signed Medication Authorization Form, in the original labeled container. This includes over-the-counter medicine such as fever reducers. Forms are in the Forms tab; the lead teacher gives the dose and logs it in the app.",
    source: "Family Handbook 6.4",
    updatedAt: T,
    updatedBy: by,
  },
  {
    id: "incidents",
    topic: "incident",
    title: "Injuries and incident reports",
    body: "Any injury, including bites, gets an incident report in the app the same day, and the director calls you for anything beyond a minor bump. To protect every family's privacy, we do not share the names of other children involved.",
    source: "Family Handbook 7.2",
    updatedAt: T,
    updatedBy: by,
  },
];

export function seedState(): State {
  return {
    version: 1,
    knowledge: SEED_KNOWLEDGE,
    modes: { ...DEFAULT_MODES },
    messages: [
      {
        id: "welcome",
        role: "ai",
        text: `Hi ${FAMILY.parent}! I'm ${ASSISTANT.name}, ${CENTER.name}'s ${ASSISTANT.label}. I answer from the center's own handbook, calendar and menu, and I'll tell you if I don't know. Anything about health or safety goes straight to a person.`,
        at: new Date().toISOString(),
      },
    ],
    items: [],
    log: [],
    classroom: [],
    pickupList: FAMILY.authorizedPickup.map((p) => ({ ...p, aliases: [...p.aliases] })),
  };
}
