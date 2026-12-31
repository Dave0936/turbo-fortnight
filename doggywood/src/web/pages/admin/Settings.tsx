import { useState } from "react";
import { bankHolidaysIn, bankHoliday } from "../../../shared/bank-holidays";
import { formatDate, salonNow } from "../../../shared/calendar";
import type { SalonSettings } from "../../../shared/settings";
import type { CallbackRequest, ClosedDate, OutboxMessage } from "../../../shared/types";
import { api, del, post } from "../../api";
import { useConfirm } from "../../components/confirm";
import { ErrorText, SkeletonRows, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { AdminLayout } from "./AdminLayout";
import { ContactCard, DropOffNotesCard, MessagesCard, RulesCard } from "./SalonDetails";

export function Settings() {
  const { tenant, toast, refreshSalon } = useSession();
  const settings = useLoad<{ salon: SalonSettings }>("/admin/settings");
  const confirm = useConfirm();
  const [backingUp, setBackingUp] = useState(false);
  const backup = async () => {
    setBackingUp(true);
    try {
      const data = await api("/admin/backup");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: `doggywood-backup-${salonNow().date}.json` });
      a.click();
      URL.revokeObjectURL(url);
      toast("Backup downloaded");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBackingUp(false);
    }
  };
  const closed = useLoad<{ closedDates: ClosedDate[] }>("/admin/closed-dates");
  const outbox = useLoad<{ outbox: OutboxMessage[]; callbacks: CallbackRequest[] }>("/admin/outbox");
  const today = salonNow().date;
  const year = Number(today.slice(0, 4));
  const upcoming = [year, year + 1, year + 2].flatMap(bankHolidaysIn).filter((b) => b.date >= today).slice(0, 12);
  const [f, setF] = useState({ date: today, kind: "salon_closed" as ClosedDate["kind"], reason: "" });
  const [error, setError] = useState<string | null>(null);

  const s = settings.data?.salon;
  const saved = async (message: string) => {
    toast(message);
    await Promise.all([settings.reload(), refreshSalon()]);
  };

  return (
    <AdminLayout title="Settings">
      <ErrorText error={settings.error} />
      <div className="cols-even">
        <div className="stack">
          <section className="dw-card stack">
            <h2 className="h6">Closed days &amp; bank holidays</h2>
            <p className="sub2">Scottish bank holidays close the salon by themselves, every year. Add other days you're closed, or choose to open on a bank holiday.</p>
            <div className="grid-2">
              <label className="dw-field">Date<input className="dw-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
              <label className="dw-field">Type
                <select className="dw-input select" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ClosedDate["kind"] })}>
                  <option value="salon_closed">Salon closed</option>
                  <option value="bank_holiday">Extra bank holiday</option>
                  <option value="open_override">Open on a bank holiday</option>
                </select>
              </label>
            </div>
            <label className="dw-field">Note<input className="dw-input" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder={bankHoliday(f.date) ?? "e.g. Staff training"} /></label>
            <ErrorText error={error} />
            <button className="dw-btn" onClick={async () => { try { setError(null); const r = await post<{ affectedBookings: number }>("/admin/closed-dates", f); toast(r.affectedBookings ? `Saved. ${r.affectedBookings} booking${r.affectedBookings === 1 ? " is" : "s are"} already on that day: move or cancel ${r.affectedBookings === 1 ? "it" : "them"} from the calendar.` : "Saved"); closed.reload(); } catch (e) { setError((e as Error).message); } }}>Add date</button>
            <div className="stack-sm">
              {closed.data?.closedDates.map((c) => (
                <div key={c.id} className="dw-post" style={{ background: "var(--ground)" }}>
                  <span className="dw-post__text">{formatDate(c.date, true)}<span>{c.kind === "open_override" ? "Open (override)" : c.kind === "bank_holiday" ? "Bank holiday" : "Closed"}{c.reason ? ` · ${c.reason}` : ""}</span></span>
                  <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={async () => { await del(`/admin/closed-dates/${c.id}`); closed.reload(); }}>Remove</button>
                </div>
              ))}
            </div>
            <h3 className="h8">Bank holidays coming up</h3>
            <p className="sub2">If the government adds a one-off bank holiday, add it above as an extra one.</p>
            <div className="row wrap" style={{ gap: 6 }}>
              {upcoming.map((b) => <span key={b.date} className="dw-tag dw-tag--mini" style={{ background: "var(--ground)" }} title={b.name}>{formatDate(b.date, true)}</span>)}
            </div>
          </section>
          {s ? <MessagesCard s={s} onSaved={saved} /> : !settings.error && <SkeletonRows n={4} h={72} />}
          <section className="dw-card stack">
            <h2 className="h6">Backup</h2>
            <p className="sub2">Download every client, dog, booking, groomer, setting and closure as one file. Keep it somewhere safe, for example once a week. {tenant?.dataMode === "supabase" ? "The free database plan doesn't keep automatic backups." : tenant?.dataMode === "d1" ? "The database can also be rewound to any point in the last week from the Cloudflare dashboard." : ""}</p>
            <button className="dw-btn dw-btn--outline" disabled={backingUp} onClick={backup}>{backingUp ? "Preparing…" : "Download backup"}</button>
          </section>
        </div>
        <div className="stack">
          <section className="dw-card stack">
            <h2 className="h6">Callback requests</h2>
            {!outbox.data?.callbacks.length && <p className="sub2">None waiting.</p>}
            {outbox.data?.callbacks.map((c) => (
              <div key={c.id} className="dw-post" style={{ background: "var(--ground)" }}>
                <span className="dw-post__text">{c.name} · <a href={`tel:${c.mobile}`}>{c.mobile}</a><span>{c.message || "Callback"} · {new Date(c.createdAt).toLocaleString("en-GB")}</span></span>
              </div>
            ))}
            <h2 className="h6">Messages sent</h2>
            <p className="sub2">{tenant?.dataMode === "mock" ? "SMS and email are mocked until Twilio/Resend keys are added; this is exactly what would have gone out." : "Latest 100 messages."}</p>
            <div className="stack-sm" style={{ maxHeight: 520, overflow: "auto" }} tabIndex={0} role="region" aria-label="Messages sent">
              {outbox.data?.outbox.map((m) => (
                <div key={m.id} className="dw-card" style={{ background: "var(--ground)", padding: 14 }}>
                  <div className="row row--between sub2"><b>{m.channel.toUpperCase()} → {m.to}</b><span>{m.status} · {new Date(m.createdAt).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}</span></div>
                  <p className="sub2" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{m.body}</p>
                </div>
              ))}
            </div>
            {tenant?.demoAuth && tenant.dataMode !== "supabase" && (
              <button className="dw-btn dw-btn--outline" onClick={async () => { if (!(await confirm({ title: "Reset the demo?", body: "Everything goes back to the sample salon, including your prices, opening hours and wording. Changes anyone made while testing are lost.", confirmLabel: "Reset demo data" }))) return; await post("/admin/demo/reset"); toast("Demo data reset"); location.reload(); }}>Reset demo data</button>
            )}
          </section>
          {s && (
            <>
              <RulesCard key={JSON.stringify(s.rules)} s={s} onSaved={saved} />
              <ContactCard key={JSON.stringify(s.contact)} s={s} onSaved={saved} />
              <DropOffNotesCard key={JSON.stringify(s.dropOff)} s={s} onSaved={saved} />
            </>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
