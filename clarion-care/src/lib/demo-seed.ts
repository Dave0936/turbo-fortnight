import { DEMO_SLUG, DEMO_TABLET_TOKEN } from "./config";
import { londonToday } from "./time";
import type {
  CircleMember,
  EmergencySheet,
  HelpAlert,
  Household,
  OrgMember,
  Organisation,
  VisitLog,
} from "./types";

export interface DemoDb {
  version: 5;
  /** Added to the real clock so the demo reads 1:35 PM at the moment it was reset. */
  clock_offset_ms: number;
  organisations: Organisation[];
  org_members: OrgMember[];
  households: Household[];
  circle_members: CircleMember[];
  visit_logs: VisitLog[];
  emergency_sheets: EmergencySheet[];
  help_alerts: HelpAlert[];
}

export const DEMO_ORG_ID = "0f0a0000-0000-4000-8000-000000000001";
export const DEMO_HOUSEHOLD_ID = "0f0a0000-0000-4000-8000-0000000000a1";
/** In demo mode the family app is signed in as David. */
export const DEMO_FAMILY_MEMBER_ID = "0f0a0000-0000-4000-8000-0000000000c1";

/** Mirrors supabase/seed.sql. Times are rebuilt as "today" on every reset. */
export function buildDemoDb(now = new Date()): DemoDb {
  const at = (h: number, m: number) => londonToday(h, m, now).toISOString();
  const created = at(9, 0);
  const pinned = londonToday(13, 35, now).getTime();

  const H2 = "0f0a0000-0000-4000-8000-0000000000a2";
  const H3 = "0f0a0000-0000-4000-8000-0000000000a3";

  return {
    version: 5,
    help_alerts: [],
    clock_offset_ms: pinned - now.getTime(),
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
        accessibility_prefs: { tremor_debounce: true, one_handed_dock: "none", voice_on: false },
        next_visit_label: "David",
        next_visit_time: at(18, 0),
        next_visit_note: "Bringing fish and chips for tea",
        next_visit_member_id: DEMO_FAMILY_MEMBER_ID,
        updated_at: at(13, 15),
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
        next_visit_time: at(16, 30),
        next_visit_note: "Tea-time visit",
        next_visit_member_id: "0f0a0000-0000-4000-8000-0000000000c4",
        updated_at: at(10, 40),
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
        next_visit_time: at(19, 0),
        next_visit_note: "Evening check-in",
        next_visit_member_id: "0f0a0000-0000-4000-8000-0000000000c6",
        updated_at: at(8, 50),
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
      {
        id: "0f0a0000-0000-4000-8000-0000000000d1",
        household_id: DEMO_HOUSEHOLD_ID,
        visitor_name: "Sarah",
        visitor_role: "Care Team",
        visitor_member_id: "0f0a0000-0000-4000-8000-0000000000c3",
        status_chips: ["Meds Prompted", "Ate Lunch", "Drank Fluids", "Low on Milk"],
        note: "Ate half her sandwich and drank a full mug of tea. Very settled today.",
        logged_at: at(13, 15),
      },
      {
        id: "0f0a0000-0000-4000-8000-0000000000d2",
        household_id: DEMO_HOUSEHOLD_ID,
        visitor_name: "Sarah",
        visitor_role: "Care Team",
        visitor_member_id: "0f0a0000-0000-4000-8000-0000000000c3",
        status_chips: ["Meds Prompted", "Drank Fluids"],
        note: "Morning tablets with toast. Listening to the radio.",
        logged_at: at(8, 40),
      },
      {
        id: "0f0a0000-0000-4000-8000-0000000000d3",
        household_id: H2,
        visitor_name: "Aisha",
        visitor_role: "Care Team",
        visitor_member_id: "0f0a0000-0000-4000-8000-0000000000c4",
        status_chips: ["Meds Prompted", "Ate Lunch"],
        note: "Cheerful, did the crossword together.",
        logged_at: at(10, 40),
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
        updated_at: at(9, 0),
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
        updated_at: at(9, 0),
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
        updated_at: at(9, 0),
      },
    ],
  };
}
