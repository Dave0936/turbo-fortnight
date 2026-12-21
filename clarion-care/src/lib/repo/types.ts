import type {
  CircleMember,
  CircleRole,
  EmergencySheet,
  Household,
  HouseholdBundle,
  HouseholdSummary,
  NewHouseholdInput,
  OrgMember,
  Organisation,
  QrContext,
  SubmitVisitInput,
  TabletPayload,
} from "../types";

export type HouseholdPatch = Partial<
  Pick<
    Household,
    "display_mode" | "accessibility_prefs" | "qr_active" | "next_visit_label" | "next_visit_time" | "next_visit_note" | "next_visit_member_id" | "custom_updates"
  >
>;

/** Everything on the Emergency Grab-Sheet that people can edit. */
export type SheetPatch = Partial<
  Pick<EmergencySheet, "baseline_summary" | "acute_alert" | "critical_meds" | "allergies" | "lpa_holder" | "gp_phone" | "agency_phone">
>;

export interface NewMemberInput {
  household_id: string;
  name: string;
  relationship: string | null;
  role: CircleRole;
  email: string | null;
  phone: string | null;
}

export type SubmitResult = { ok: true; display_name: string } | { ok: false; error: string };

/**
 * One data API for every screen. `createLocalRepo` keeps it all in localStorage and syncs tabs
 * with BroadcastChannel; `createSupabaseRepo` uses RLS-protected tables, RPCs and Realtime.
 */
export interface Repo {
  mode: "demo" | "supabase";

  /** Living-room tablet. `key` is the household's tablet token (or the demo slug). */
  getTablet(key: string): Promise<TabletPayload | null>;
  subscribeTablet(key: string, onChange: () => void): () => void;

  /** Write-only carer handover. */
  getQrContext(slug: string): Promise<QrContext | null>;
  submitQrVisit(input: SubmitVisitInput): Promise<SubmitResult>;
  /** "I Need Help" from the tablet. Tells the Care Circle and the provider. */
  raiseHelp(key: string): Promise<boolean>;
  /** The person tapped "Got it" on a reminder (optional: it goes by itself after 30 minutes). */
  reminderSeen(key: string, reminderId: string): Promise<void>;

  /** Family Care Circle: the household the signed-in person belongs to. */
  getMyHousehold(): Promise<{ bundle: HouseholdBundle; me: CircleMember | null } | null>;

  getBundle(householdId: string): Promise<HouseholdBundle | null>;
  subscribeHousehold(householdId: string, onChange: () => void): () => void;
  updateHousehold(id: string, patch: HouseholdPatch): Promise<void>;
  acknowledgeHelp(alertId: string): Promise<void>;
  /** Puts a reminder on the living-room screen, with a chime and the words read aloud. */
  sendReminder(householdId: string, message: string): Promise<void>;
  /** Creates or updates the Emergency Grab-Sheet. The provider and the Welfare PoA admin can do this. */
  saveSheet(householdId: string, patch: SheetPatch): Promise<void>;
  rotateQr(householdId: string): Promise<string>;
  addMember(input: NewMemberInput): Promise<CircleMember>;
  setMemberActive(memberId: string, active: boolean): Promise<void>;
  removeMember(memberId: string): Promise<void>;
  /** Saves a photo (already resized, see lib/photo.ts) for a circle member. */
  setMemberPhoto(memberId: string, photo: Blob): Promise<void>;
  removeMemberPhoto(memberId: string): Promise<void>;
  /** Turns a stored avatar_url into something an <img> can show. Signed and short-lived with Supabase. */
  photoUrl(avatarUrl: string): Promise<string | null>;
  /** Returns a one-time sign-in link. With Supabase, the invite is also emailed. */
  inviteMember(memberId: string): Promise<{ link: string; emailed: boolean }>;

  /** Provider / council admin. */
  getOrg(): Promise<{ org: Organisation; me: OrgMember | null } | null>;
  listHouseholds(): Promise<HouseholdSummary[]>;
  subscribeOrg(onChange: () => void): () => void;
  createHousehold(input: NewHouseholdInput): Promise<Household>;

  resetDemo(): Promise<void>;
  signOut(area: "admin" | "family"): Promise<void>;
}
