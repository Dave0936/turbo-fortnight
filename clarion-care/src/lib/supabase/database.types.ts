// Hand-written to match supabase/migrations/0001_init.sql.
// Once your project exists you can regenerate it with:
//   npx supabase gen types typescript --project-id <ref> > src/lib/supabase/database.types.ts
import type {
  AccessibilityPrefs,
  CircleRole,
  CriticalMed,
  CustomUpdate,
  DisplayMode,
  OrgRole,
  OrgType,
  QrContext,
  TabletPayload,
} from "../types";

/** get_tablet_display returns member ids for photos; the repo turns them into URLs. */
type TabletPayloadRow = Omit<TabletPayload, "latest_visit" | "next_visit" | "reminder"> & {
  reminder: (Omit<NonNullable<TabletPayload["reminder"]>, "photo"> & { photo_member: string | null }) | null;
  latest_visit: (Omit<NonNullable<TabletPayload["latest_visit"]>, "photo"> & { photo_member: string | null }) | null;
  next_visit: (Omit<NonNullable<TabletPayload["next_visit"]>, "photo"> & { photo_member: string | null }) | null;
};

type Table<Row, Required extends keyof Row> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      organisations: Table<{ id: string; name: string; type: OrgType; created_at: string }, "name" | "type">;
      org_members: Table<
        { id: string; org_id: string; user_id: string | null; role: OrgRole; name: string; email: string },
        "org_id" | "role" | "name" | "email"
      >;
      households: Table<
        {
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
          next_visit_member_id: string | null;
          custom_updates: CustomUpdate[];
          updated_at: string;
        },
        "org_id" | "slug" | "display_name"
      >;
      circle_members: Table<
        {
          id: string;
          household_id: string;
          user_id: string | null;
          name: string;
          relationship: string | null;
          calls_them: string | null;
          role: CircleRole;
          email: string | null;
          phone: string | null;
          avatar_url: string | null;
          is_active: boolean;
        },
        "household_id" | "name" | "role"
      >;
      visit_logs: Table<
        {
          id: string;
          household_id: string;
          visitor_name: string;
          visitor_role: string | null;
          visitor_member_id: string | null;
          status_chips: string[];
          note: string | null;
          logged_at: string;
        },
        "household_id" | "visitor_name"
      >;
      emergency_sheets: Table<
        {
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
        },
        "household_id"
      >;
      help_alerts: Table<
        { id: string; household_id: string; raised_at: string; acknowledged_at: string | null; acknowledged_by: string | null },
        "household_id"
      >;
      reminders: Table<
        { id: string; household_id: string; message: string; sent_by: string; sent_at: string; seen_at: string | null; sender_member_id: string | null },
        "household_id" | "message"
      >;
    };
    Views: Record<never, never>;
    Functions: {
      submit_qr_visit: {
        Args: { p_slug: string; p_visitor_name: string; p_visitor_role: string; p_status_chips: string[]; p_note: string; p_member_id?: string | null };
        Returns: { ok: boolean; display_name?: string; error?: string };
      };
      get_qr_context: { Args: { p_slug: string }; Returns: QrContext | null };
      get_tablet_display: { Args: { p_token: string }; Returns: TabletPayloadRow | null };
      raise_help_alert: { Args: { p_token: string }; Returns: { ok: boolean } };
      acknowledge_help_alert: { Args: { p_id: string }; Returns: undefined };
      send_reminder: { Args: { p_household: string; p_message: string }; Returns: string };
      reminder_seen: { Args: { p_token: string; p_id: string }; Returns: undefined };
      claim_my_memberships: { Args: Record<string, never>; Returns: number };
      rotate_qr_slug: { Args: { p_household_id: string }; Returns: string };
      create_household: { Args: { p_org_id: string; p: Record<string, unknown> }; Returns: string };
      reset_demo_household: { Args: Record<string, never>; Returns: undefined };
      can_manage_household: { Args: { p_household: string }; Returns: boolean };
      is_poa_admin: { Args: { p_household: string }; Returns: boolean };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}
