"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { DemoBadge } from "@/components/ui";
import { useLive } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data, loading, error } = useLive((repo) => repo.getOrg(), null, []);

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="no-print border-b-[1.5px] border-line bg-elevated">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-5">
            <Link href="/admin" aria-label="Clarion Care admin home"><Logo height={36} /></Link>
            <span className="hidden h-8 w-px bg-line sm:block" aria-hidden="true" />
            <div className="hidden sm:block">
              <p className="m-0 font-display text-[18px] font-semibold leading-tight">{data?.org.name ?? " "}</p>
              <p className="m-0 text-[14px] text-ink-2">
                {data?.org.type === "council" ? "Council" : "Care provider"} portal{data?.me ? ` · ${data.me.name}` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <DemoBadge />
            <button
              type="button"
              className="cca-btn cca-btn--quiet"
              onClick={async () => {
                await getRepo().signOut("admin");
                router.replace("/admin/login");
                router.refresh();
              }}
            >
              <Icon name="logout" /> Sign out
            </button>
          </div>
        </div>
      </header>
      {loading ? (
        <p className="p-8 text-center text-ink-2" aria-busy="true">Loading…</p>
      ) : !data ? (
        <main className="mx-auto max-w-[560px] p-8 text-center">
          <h1 className="font-display text-[24px] font-semibold">This account isn&rsquo;t linked to an organisation</h1>
          <p className="text-ink-2">
            Ask your organisation&rsquo;s Clarion Care admin to add your email address as an org admin or coordinator. {error ? `(${error})` : ""}
          </p>
        </main>
      ) : (
        children
      )}
    </div>
  );
}
