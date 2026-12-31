// App-wide context: tenant config, who's signed in, the booking draft, toasts.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { publicSettings, startingSettings, type PublicSettings } from "../shared/settings";
import type { PublicTenantConfig } from "../shared/tenant";
import type { Actor, CoatCondition, SizeTier, Temperament } from "../shared/types";
import { api, getPersona, setAccessToken, setPersona } from "./api";
import { ToastHost, UndoHost } from "./motion";

export interface BookingDraft {
  packageId: string;
  addOnIds: string[];
  date?: string;
  startMin?: number;
  groomerId: string | null;
  note: string;
  dog: { id?: string; name: string; breed: string; size: SizeTier; weightKg?: number; photoUrl?: string; birthDate?: string };
  owner: { firstName: string; lastName: string; mobile: string; email?: string };
  coat: CoatCondition;
  temperament: Temperament[];
  vaccinationNotes: string;
  vetNotes: string;
  groomerNotes: string;
  socialPhotoConsent: boolean;
  policyAccepted: boolean;
}

export const emptyDraft: BookingDraft = {
  packageId: "full_groom",
  addOnIds: [],
  groomerId: null,
  note: "",
  dog: { name: "", breed: "", size: "medium" },
  owner: { firstName: "", lastName: "", mobile: "" },
  coat: "good",
  temperament: [],
  vaccinationNotes: "",
  vetNotes: "",
  groomerNotes: "",
  socialPhotoConsent: false,
  policyAccepted: false,
};

interface Session {
  tenant: PublicTenantConfig | null;
  /** Packages, prices, hours and policy. Nothing is on offer until they've loaded, so an old price is never shown. */
  salon: PublicSettings;
  /** Fetch the settings again, after the owner saves or a booking says they've changed. */
  refreshSalon: () => Promise<void>;
  actor: Actor | null;
  /** Cloudflare Access: signed in with an email that isn't set up yet. */
  unknownEmail: string | null;
  ready: boolean;
  signInAs: (persona: "client" | "staff" | "owner" | null) => Promise<void>;
  signInWithOtp: (contact: string) => Promise<string>;
  draft: BookingDraft;
  setDraft: (update: Partial<BookingDraft> | ((d: BookingDraft) => BookingDraft)) => void;
  resetDraft: () => void;
  toast: (msg: string) => void;
  /** Does something in a few seconds, unless they press Undo. Leaving the page does it straight away. */
  undoable: (u: Undoable) => void;
  /** The ids of things that have gone, or are about to. Lists leave them out. */
  gone: string[];
}

interface Undoable {
  id: string;
  /** While it can still be stopped: "Removing Sarah Brown". */
  message: string;
  done: string;
  undone: string;
  /** `leaving`: the page is closing, so there's no time to wait for an answer. */
  run: (leaving: boolean) => Promise<unknown>;
}
const UNDO_SECONDS = 10;

const Ctx = createContext<Session | null>(null);
const notLoaded: PublicSettings = publicSettings({ ...startingSettings, packages: [], addOns: [] });

function loadDraft(): BookingDraft {
  try {
    const raw = sessionStorage.getItem("dw_draft");
    return raw ? { ...emptyDraft, ...JSON.parse(raw) } : emptyDraft;
  } catch {
    return emptyDraft;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [tenant, setTenant] = useState<PublicTenantConfig | null>(null);
  const [actor, setActor] = useState<Actor | null>(null);
  const [unknownEmail, setUnknownEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [draft, setDraftState] = useState<BookingDraft>(loadDraft);
  const [toastMsg, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const [supabase, setSupabase] = useState<any>(null);
  const [undo, setUndo] = useState<Undoable | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const waiting = useRef<{ u: Undoable; timer: ReturnType<typeof setTimeout> } | null>(null);

  const toast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  /** Ends the wait. Either it happens now, or it never does. */
  const settle = useCallback((how: "do" | "leaving" | "undo") => {
    const w = waiting.current;
    if (!w) return;
    waiting.current = null;
    clearTimeout(w.timer);
    setUndo(null);
    const back = () => setGone((ids) => ids.filter((x) => x !== w.u.id));
    if (how === "undo") {
      back();
      toast(w.u.undone);
      return;
    }
    w.u.run(how === "leaving").then(() => toast(w.u.done), (e: Error) => {
      back();
      toast(e.message);
    });
  }, [toast]);
  const undoable = useCallback((u: Undoable) => {
    settle("do"); // one at a time
    waiting.current = { u, timer: setTimeout(() => settle("do"), UNDO_SECONDS * 1000) };
    setGone((ids) => [...ids, u.id]);
    setUndo(u);
  }, [settle]);
  useEffect(() => {
    // Phones can close a page without a word once it's out of sight.
    const leave = () => settle("leaving");
    const hidden = () => document.visibilityState === "hidden" && leave();
    addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [settle]);

  const refreshMe = useCallback(async () => {
    const me = await api<{ actor: Actor | null; email?: string }>("/me").catch(() => ({ actor: null, email: undefined }));
    setActor(me.actor);
    setUnknownEmail(me.actor ? null : me.email ?? null);
    return me.actor;
  }, []);

  useEffect(() => {
    (async () => {
      const t = await api<PublicTenantConfig>("/tenant");
      setTenant(t);
      if (t.dataMode === "supabase" && t.supabase) {
        // Live auth: passwordless sign-in by email or SMS code (Supabase Auth).
        const { createClient } = await import("@supabase/supabase-js");
        const sb = createClient(t.supabase.url, t.supabase.anonKey);
        setSupabase(sb);
        const { data } = await sb.auth.getSession();
        setAccessToken(data.session?.access_token ?? null);
        sb.auth.onAuthStateChange((_e: unknown, s: { access_token?: string } | null) => {
          setAccessToken(s?.access_token ?? null);
          refreshMe();
        });
      } else if (!t.demoAuth) {
        setPersona(null);
      }
      await refreshMe();
      setReady(true);
    })().catch(() => setReady(true));
  }, [refreshMe]);

  const refreshSalon = useCallback(async () => setTenant(await api<PublicTenantConfig>("/tenant")), []);

  const value = useMemo<Session>(
    () => ({
      tenant,
      salon: tenant?.salon ?? notLoaded,
      refreshSalon,
      actor,
      unknownEmail,
      ready,
      async signInAs(p) {
        if (!p && tenant?.staffSignIn === "access") {
          // Ends the Cloudflare Access session; the next visit asks for a new code.
          location.href = "/cdn-cgi/access/logout";
          return;
        }
        setPersona(p);
        if (!p && supabase) await supabase.auth.signOut();
        await refreshMe();
      },
      async signInWithOtp(contact) {
        if (!supabase) throw new Error("Sign-in opens once the live database is connected. Use a demo persona for now.");
        const isEmail = contact.includes("@");
        const { error } = isEmail
          ? await supabase.auth.signInWithOtp({ email: contact, options: { emailRedirectTo: location.origin + "/home" } })
          : await supabase.auth.signInWithOtp({ phone: contact });
        if (error) throw new Error(error.message);
        return isEmail ? "Check your email for a sign-in link." : "We've texted you a code.";
      },
      draft,
      setDraft(update) {
        setDraftState((d) => {
          const next = typeof update === "function" ? update(d) : { ...d, ...update };
          sessionStorage.setItem("dw_draft", JSON.stringify(next));
          return next;
        });
      },
      resetDraft() {
        sessionStorage.removeItem("dw_draft");
        setDraftState(emptyDraft);
      },
      toast,
      undoable,
      gone,
    }),
    [tenant, actor, unknownEmail, ready, draft, supabase, refreshMe, refreshSalon, toast, undoable, gone],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <ToastHost message={undo ? null : toastMsg} />
      <UndoHost message={undo?.message ?? null} seconds={UNDO_SECONDS} onUndo={() => settle("undo")} />
    </Ctx.Provider>
  );
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error("SessionProvider missing");
  return s;
}

export { getPersona };
