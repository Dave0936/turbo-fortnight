// Row shapes mirror supabase/migrations/0001_init.sql.

export type OrgType = "provider" | "council";
export type OrgRole = "org_admin" | "coordinator";
export type DisplayMode = "good_day" | "tough_day";
export type CircleRole = "poa_admin" | "family" | "carer_qr";
export type Dock = "none" | "left" | "right";

export interface AccessibilityPrefs {
  tremor_debounce: boolean;
  one_handed_dock: Dock;
  voice_on: boolean;
  /** Good Day screen in the high-contrast theme. Tough Day is always high contrast. */
  high_contrast?: boolean;
  /** Bedtime reminder, "HH:MM" in UK time. Missing or null means off. */
  bedtime?: string | null;
  /** An optional line said after the bedtime reminder, e.g. "Lock the back door." */
  bedtime_note?: string | null;
}

/** An extra quick update the provider adds for one household, on top of the built-in four. */
export interface CustomUpdate {
  /** What the carer taps, e.g. "Bins Out". */
  label: string;
  /** What the living-room screen says, e.g. "The bins are out." Null keeps it off the screen. */
  tablet_line: string | null;
  /** Something to buy: shown to the family as a marigold "worth picking some up" flag. */
  shopping: boolean;
}

export interface Organisation {
  id: string;
  name: string;
  type: OrgType;
  created_at: string;
}

export interface OrgMember {
  id: string;
  org_id: string;
  user_id: string | null;
  role: OrgRole;
  name: string;
  email: string;
}

export interface Household {
  id: string;
  org_id: string;
  slug: string;
  tablet_token: string;
  display_name: string;
  age: number | null;
  display_mode: DisplayMode;
  qr_active: boolean;
  accessibility_prefs: AccessibilityPrefs;
  next_visit_label: string | null;
  next_visit_time: string | null;
  next_visit_note: string | null;
  /** The circle member who is coming next, so their photo can show. */
  next_visit_member_id: string | null;
  /** Extra quick updates for carers. Only the provider can change these. */
  custom_updates: CustomUpdate[];
  updated_at: string;
}

export interface CircleMember {
  id: string;
  household_id: string;
  user_id: string | null;
  name: string;
  relationship: string | null;
  /** What this person calls them on notifications, e.g. "Mum". Falls back to their first name. */
  calls_them: string | null;
  role: CircleRole;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  is_active: boolean;
}

export interface VisitLog {
  id: string;
  household_id: string;
  visitor_name: string;
  visitor_role: string | null;
  /** Set when the carer picked themselves from the roster, so their photo can show. */
  visitor_member_id: string | null;
  status_chips: string[];
  note: string | null;
  logged_at: string;
}

export interface CriticalMed {
  name: string;
  note?: string;
}

export interface EmergencySheet {
  id: string;
  household_id: string;
  baseline_summary: string | null;
  acute_alert: string | null;
  critical_meds: CriticalMed[];
  allergies: string[];
  lpa_holder: string | null;
  gp_phone: string | null;
  agency_phone: string | null;
  updated_at: string;
}

/** An "I Need Help" press on the living-room tablet. */
export interface HelpAlert {
  id: string;
  household_id: string;
  raised_at: string;
  acknowledged_at: string | null;
  acknowledged_by: string | null;
}

/** A reminder the Care Circle sends to the living-room screen, e.g. "Time to get ready for bed." */
export interface Reminder {
  id: string;
  household_id: string;
  message: string;
  sent_by: string;
  sent_at: string;
  /** The circle member who sent it, for their photo on the screen. Null for the provider's staff. */
  sender_member_id?: string | null;
  /** When the person tapped "Got it" on the screen. No tap is needed: it goes by itself after 30 minutes. */
  seen_at: string | null;
}

/** Everything a signed-in circle member or org admin sees about one household. */
export interface HouseholdBundle {
  household: Household;
  members: CircleMember[];
  visits: VisitLog[];
  sheet: EmergencySheet | null;
  /** Help alerts from the last day, newest first. */
  alerts: HelpAlert[];
  /** Reminders sent in the last day, newest first. */
  reminders: Reminder[];
}

/** The minimal, non-sensitive payload the living-room tablet may read. */
export interface TabletPayload {
  display_name: string;
  display_mode: DisplayMode;
  accessibility_prefs: AccessibilityPrefs;
  latest_visit: { visitor_name: string; logged_at: string; summary: string; photo: string | null } | null;
  next_visit: { label: string; time: string | null; note: string | null; photo: string | null } | null;
  /** The latest help press in the last 30 minutes, and who has picked it up. */
  help: { raised_at: string; acknowledged_by: string | null } | null;
  /** A reminder from the Care Circle, shown for 30 minutes unless "Got it" is tapped first. */
  reminder: { id: string; message: string; sent_by: string; sent_at: string; photo: string | null } | null;
}

/** What an anonymous carer on /v/[slug] may see: a first name and a roster of first names. */
export interface QrContext {
  display_name: string;
  roster: { id: string; name: string; role_label: string }[];
  /** This household's extra quick updates (labels only). */
  updates: { label: string; shopping: boolean }[];
}

export interface HouseholdSummary {
  household: Household;
  last_visit_at: string | null;
  last_visitor: string | null;
  member_count: number;
}

export interface NewHouseholdInput {
  display_name: string;
  age: number | null;
  display_mode: DisplayMode;
  baseline_summary: string;
  acute_alert: string;
  critical_meds: CriticalMed[];
  allergies: string[];
  next_visit_label: string;
  next_visit_time: string | null;
  next_visit_note: string;
}

export interface SubmitVisitInput {
  slug: string;
  visitor_name: string;
  visitor_role: string;
  /** Roster id of the visitor; null for "Neighbour" or anyone not on the roster. */
  member_id: string | null;
  status_chips: string[];
  note: string;
}

export const DEFAULT_PREFS: AccessibilityPrefs = {
  tremor_debounce: false,
  one_handed_dock: "none",
  voice_on: false,
};

export const QUICK_UPDATES = [
  "Meds Prompted",
  "Ate Lunch",
  "Drank Fluids",
  "Low on Milk",
] as const;

/** Chips that mean "something needs buying", shown as a marigold flag rather than a status. */
export const SHOPPING_CHIPS = new Set(["Low on Milk"]);
