import { DEMO_SLUG, DEMO_TABLET_TOKEN } from "./config";
import { londonHour, londonToday } from "./time";
import type {
  CircleMember,
  EmergencySheet,
  HelpAlert,
  Household,
  OrgMember,
  Organisation,
  Reminder,
  VisitLog,
} from "./types";

export interface DemoDb {
  version: 8;
  /** When this story was built. A new story is built each UK day. */
  seeded_at: string;
  /** Always 0: the demo runs on real UK time. Kept so older code paths still read a number. */
  clock_offset_ms: number;
  organisations: Organisation[];
  org_members: OrgMember[];
  households: Household[];
  circle_members: CircleMember[];
  visit_logs: VisitLog[];
  emergency_sheets: EmergencySheet[];
  help_alerts: HelpAlert[];
  reminders: Reminder[];
}

export const DEMO_ORG_ID = "0f0a0000-0000-4000-8000-000000000001";
export const DEMO_HOUSEHOLD_ID = "0f0a0000-0000-4000-8000-0000000000a1";
/** In demo mode the family app is signed in as David. */
export const DEMO_FAMILY_MEMBER_ID = "0f0a0000-0000-4000-8000-0000000000c1";

const MIN = 60_000;
const DAY = 86_400_000;
const roundDown = (t: number, mins: number) => Math.floor(t / (mins * MIN)) * mins * MIN;

type Scene = "morning" | "lunch" | "tea" | "bedtime";
const VISIT: Record<Scene, { chips: string[]; note: string }> = {
  morning: { chips: ["Meds Prompted", "Drank Fluids"], note: "Morning tablets with toast. Listening to the radio." },
  lunch: { chips: ["Meds Prompted", "Ate Lunch", "Drank Fluids", "Low on Milk"], note: "Ate half her sandwich and drank a full mug of tea. Very settled today." },
  tea: { chips: ["Meds Prompted", "Drank Fluids", "Low on Milk"], note: "Had soup and a cup of tea. Watching the quiz on the telly." },
  bedtime: { chips: ["Meds Prompted", "Drank Fluids"], note: "Evening tablets and a hot chocolate. Settled in her chair, ready for bed soon." },
};
const sceneAt = (h: number): Scene => (h < 11 ? "morning" : h < 16 ? "lunch" : h < 21 ? "tea" : "bedtime");

/**
 * Mirrors supabase/seed.sql, built around the real UK time: Sarah has just been (about 20 minutes ago)
 * with a visit that suits the time of day, and David is coming later. Before 7 AM the story is last night's.
 */
export function buildDemoDb(now = new Date()): DemoDb {
  const t = now.getTime();
  const night = londonHour(now) < 7;
  const day = night ? -1 : 0;
  const at = (h: number, m: number, shift = day) => new Date(londonToday(h, m, now).getTime() + shift * DAY).toISOString();
  const iso = (ms: number) => new Date(ms).toISOString();

  // Sarah's latest visit, and the earlier ones that day.
  const last = night ? at(21, 30) : iso(roundDown(t - 20 * MIN, 5));
  const scene = sceneAt(londonHour(new Date(last)));
  const earlier: { scene: Scene; at: string }[] = [];
  if (scene !== "morning") earlier.push({ scene: "morning", at: at(8, 40) });
  if (scene === "tea" || scene === "bedtime") earlier.push({ scene: "lunch", at: at(12, 50) });
  if (scene === "bedtime") earlier.push({ scene: "tea", at: at(17, 30) });

  // David is coming in about four and a half hours, or tomorrow morning if that would be late.
  // Capped at 7 PM while there's still time today, so evenings have someone coming too.
  const sevenPm = Date.parse(at(19, 0, 0));
  let next = Math.min(roundDown(t + 4 * 60 * MIN + 25 * MIN, 15), sevenPm);
  if (night) next = Date.parse(at(10, 0, 0));
  else if (next - t < 45 * MIN) next = Date.parse(at(10, 0, 1));
  const nh = londonHour(new Date(next));
  const nextNote = nh < 11 ? "Coming for a cup of tea and a chat" : nh < 14 ? "Taking you out for lunch" : nh >= 16 ? "Bringing fish and chips for tea" : "Coming for a cup of tea and a chat";

  const created = iso(roundDown(t - 5 * 60 * MIN, 15));

  const H2 = "0f0a0000-0000-4000-8000-0000000000a2";
  const H3 = "0f0a0000-0000-4000-8000-0000000000a3";

  return {
    version: 8,
    seeded_at: now.toISOString(),
    help_alerts: [],
    reminders: [],
    clock_offset_ms: 0,
    organisations: [{ id: DEMO_ORG_ID, name: "Forth Valley Care", type: "provider", created_at: created }],
    org_members: [
      { id: "0f0a0000-0000-4000-8000-0000000000b1", org_id: DEMO_ORG_ID, user_id: null, role: "org_admin", name: "Fiona Grant", email: "fiona@forthvalleycare.example" },
      { id: "0f0a0000-0000-4000-8000-0000000000b2", org_id: DEMO_ORG_ID, user_id: null, role: "coordinator", name: "Ravi Shah", email: "ravi@forthvalleycare.example" },
    ],
    households: [
      {
        id: DEMO_HOUSEHOLD_ID,
        org_id: DEMO_ORG_ID,
        slug: DEMO_SLUG,
        tablet_token: DEMO_TABLET_TOKEN,
        display_name: "Margaret",
        age: 82,
        display_mode: "good_day",
        qr_active: true,
        accessibility_prefs: { tremor_debounce: true, one_handed_dock: "none", voice_on: true, bedtime: "21:30", bedtime_note: "Lock the back door and take a glass of water up with you." },
        next_visit_label: "David",
        next_visit_time: iso(next),
        next_visit_note: nextNote,
        next_visit_member_id: DEMO_FAMILY_MEMBER_ID,
        custom_updates: [
          { label: "Bins Out", tablet_line: "The bins are out for collection.", shopping: false },
          { label: "Low on Bread", tablet_line: null, shopping: true },
        ],
        updated_at: last,
      },
      {
        id: H2,
        org_id: DEMO_ORG_ID,
        slug: "william-k7p2qd",
        tablet_token: "8a6f3c1e-2b4d-4e5f-9a10-c1a210000002",
        display_name: "William",
        age: 88,
        display_mode: "good_day",
        qr_active: true,
        accessibility_prefs: { tremor_debounce: false, one_handed_dock: "right", voice_on: true },
        next_visit_label: "Aisha",
        next_visit_time: iso(roundDown(t + 3 * 60 * MIN, 15)),
        next_visit_note: "Next care visit",
        next_visit_member_id: "0f0a0000-0000-4000-8000-0000000000c4",
        custom_updates: [],
        updated_at: iso(roundDown(t - 3 * 60 * MIN, 5)),
      },
      {
        id: H3,
        org_id: DEMO_ORG_ID,
        slug: "jean-m4w9tx",
        tablet_token: "8a6f3c1e-2b4d-4e5f-9a10-c1a210000003",
        display_name: "Jean",
        age: 79,
        display_mode: "tough_day",
        qr_active: false,
        accessibility_prefs: { tremor_debounce: false, one_handed_dock: "none", voice_on: false },
        next_visit_label: "Tom",
        next_visit_time: iso(roundDown(t + 5 * 60 * MIN + 30 * MIN, 15)),
        next_visit_note: "Popping in for a chat",
        next_visit_member_id: "0f0a0000-0000-4000-8000-0000000000c6",
        custom_updates: [],
        updated_at: created,
      },
    ],
    circle_members: [
      { id: DEMO_FAMILY_MEMBER_ID, household_id: DEMO_HOUSEHOLD_ID, user_id: null, name: "David", relationship: "Son", calls_them: "Mum", role: "poa_admin", email: "david@example.com", phone: "07700 900123", avatar_url: "/demo/david.jpg", is_active: true },
      { id: "0f0a0000-0000-4000-8000-0000000000c2", household_id: DEMO_HOUSEHOLD_ID, user_id: null, name: "Claire", relationship: "Sister", calls_them: "Margaret", role: "family", email: "claire@example.com", phone: "07700 900456", avatar_url: "/demo/claire.jpg", is_active: true },
      { id: "0f0a0000-0000-4000-8000-0000000000c3", household_id: DEMO_HOUSEHOLD_ID, user_id: null, name: "Sarah", relationship: "Care Team", calls_them: null, role: "carer_qr", email: null, phone: null, avatar_url: "/demo/sarah.jpg", is_active: true },
      { id: "0f0a0000-0000-4000-8000-0000000000c4", household_id: H2, user_id: null, name: "Aisha", relationship: "Care Team", calls_them: null, role: "carer_qr", email: null, phone: null, avatar_url: null, is_active: true },
      { id: "0f0a0000-0000-4000-8000-0000000000c5", household_id: H2, user_id: null, name: "Morag", relationship: "Daughter", calls_them: "Dad", role: "poa_admin", email: "morag@example.com", phone: "07700 900789", avatar_url: null, is_active: true },
      { id: "0f0a0000-0000-4000-8000-0000000000c6", household_id: H3, user_id: null, name: "Tom", relationship: "Nephew", calls_them: "Auntie Jean", role: "family", email: "tom@example.com", phone: null, avatar_url: null, is_active: true },
    ],
    visit_logs: [
      ...[{ scene, at: last }, ...earlier].map((v, n) => ({
        id: `0f0a0000-0000-4000-8000-0000000000d${n + 1}`,
        household_id: DEMO_HOUSEHOLD_ID,
        visitor_name: "Sarah",
        visitor_role: "Care Team",
        visitor_member_id: "0f0a0000-0000-4000-8000-0000000000c3",
        // Only the latest visit flags the milk, so the family sees it once.
        status_chips: n === 0 ? VISIT[v.scene].chips : VISIT[v.scene].chips.filter((c) => c !== "Low on Milk"),
        note: VISIT[v.scene].note,
        logged_at: v.at,
      })),
      {
        id: "0f0a0000-0000-4000-8000-0000000000d9",
        household_id: H2,
        visitor_name: "Aisha",
        visitor_role: "Care Team",
        visitor_member_id: "0f0a0000-0000-4000-8000-0000000000c4",
        status_chips: ["Meds Prompted", "Drank Fluids"],
        note: "Cheerful, did the crossword together.",
        logged_at: iso(roundDown(t - 3 * 60 * MIN, 5)),
      },
    ],
    emergency_sheets: [
      {
        id: "0f0a0000-0000-4000-8000-0000000000e1",
        household_id: DEMO_HOUSEHOLD_ID,
        baseline_summary: "Recognises family, walks with wheeled frame",
        acute_alert: "Sudden disorientation + fall",
        critical_meds: [
          { name: "Apixaban 5mg", note: "Blood Thinner — Head-Injury Alert" },
          { name: "Donepezil 10mg" },
        ],
        allergies: ["Penicillin"],
        lpa_holder: "David (Son)",
        gp_phone: "01786 000111",
        agency_phone: "01786 000222",
        updated_at: created,
      },
      {
        id: "0f0a0000-0000-4000-8000-0000000000e2",
        household_id: H2,
        baseline_summary: "Independent indoors, hard of hearing (left ear)",
        acute_alert: null,
        critical_meds: [{ name: "Metformin 500mg" }],
        allergies: [],
        lpa_holder: "Morag (Daughter)",
        gp_phone: "01786 000333",
        agency_phone: "01786 000222",
        updated_at: created,
      },
      {
        id: "0f0a0000-0000-4000-8000-0000000000e3",
        household_id: H3,
        baseline_summary: "Chats happily, needs reminders for meals",
        acute_alert: null,
        critical_meds: [],
        allergies: ["Latex"],
        lpa_holder: null,
        gp_phone: "01786 000444",
        agency_phone: "01786 000222",
        updated_at: created,
      },
    ],
  };
}
