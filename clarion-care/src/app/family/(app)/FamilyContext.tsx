"use client";

import { createContext, useContext } from "react";
import { useLive } from "@/lib/hooks";
import type { CircleMember, HouseholdBundle } from "@/lib/types";

type Ctx = {
  bundle: HouseholdBundle;
  me: CircleMember | null;
  /** Power of Attorney admins may change roles and the grab-sheet. */
  isPoa: boolean;
  refresh: () => Promise<void>;
};

const FamilyCtx = createContext<Ctx | null>(null);

export function useFamily(): Ctx {
  const c = useContext(FamilyCtx);
  if (!c) throw new Error("useFamily must be used inside FamilyProvider");
  return c;
}

export function FamilyProvider({ children, fallback }: { children: React.ReactNode; fallback: (state: "loading" | "none", error?: string | null) => React.ReactNode }) {
  const mine = useLive((repo) => repo.getMyHousehold(), null, []);
  const householdId = mine.data?.bundle.household.id;
  // Once we know the household, follow it live.
  const live = useLive(
    (repo) => (householdId ? repo.getBundle(householdId) : Promise.resolve(null)),
    householdId ? (repo, cb) => repo.subscribeHousehold(householdId, cb) : null,
    [householdId],
  );

  if (mine.loading) return <>{fallback("loading")}</>;
  if (!mine.data) return <>{fallback("none", mine.error)}</>;
  const bundle = live.data ?? mine.data.bundle;
  const me = mine.data.me;
  return (
    <FamilyCtx.Provider value={{ bundle, me, isPoa: me?.role === "poa_admin", refresh: live.refresh }}>{children}</FamilyCtx.Provider>
  );
}
