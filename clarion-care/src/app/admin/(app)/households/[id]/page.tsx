"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Icon } from "@/components/Icon";
import { useRoomLink } from "@/components/DemoRoom";
import { GrabSheetForm } from "@/components/GrabSheetForm";
import { PhotoPicker } from "@/components/Photo";
import { QrCard } from "@/components/QrCard";
import { Avatar, Field, Notice, Segmented, SettingRow, Switch } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/config";
import { lastVisitText } from "@/lib/format";
import { useLive, useNow } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";
import { QUICK_UPDATES, SHOPPING_CHIPS, type CircleMember, type CircleRole, type CustomUpdate, type DisplayMode, type HouseholdBundle } from "@/lib/types";

export default function HouseholdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error } = useLive((repo) => repo.getBundle(id), (repo, cb) => repo.subscribeHousehold(id, cb), [id]);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);

  if (data === undefined && !error) return <p className="p-8 text-center text-ink-2" aria-busy="true">Loading…</p>;
  if (!data) {
    return (
      <main className="mx-auto max-w-[640px] p-8">
        <Notice tone="flag">This household doesn&rsquo;t exist or belongs to another organisation. {error ?? ""}</Notice>
        <p><Link href="/admin" className="font-bold text-brand">Back to all households</Link></p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <Link href="/admin" className="no-print -my-2 inline-flex min-h-11 w-fit items-center gap-1 text-[16px] font-bold text-brand no-underline">
        <Icon name="back" /> All households
      </Link>
      <Summary b={data} origin={origin} />
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="no-print flex min-w-0 flex-col gap-6">
          <Circle b={data} />
          <Roster b={data} />
          <QuickUpdates b={data} />
          <GrabSheet b={data} />
        </div>
        <QrManagement b={data} origin={origin} />
      </div>
    </main>
  );
}

function Summary({ b, origin }: { b: HouseholdBundle; origin: string }) {
  const h = b.household;
  const now = useNow(30_000);
  const tabletUrl = useRoomLink(`${origin}/tablet?t=${h.tablet_token}`);
  return (
    <section className="cca-card no-print flex flex-wrap items-center justify-between gap-5 p-5 sm:p-6">
      <div className="flex min-w-0 items-center gap-4">
        <Avatar name={h.display_name} size="lg" />
        <div>
          <h1 className="m-0 font-display text-[30px] font-bold leading-tight">
            {h.display_name}
            {h.age ? <span className="font-normal text-ink-2"> ({h.age})</span> : null}
          </h1>
          <p className="m-0 mt-1 text-[15px] text-ink-2">
            Last carer visit: <span className="font-mono">{lastVisitText(b.visits[0]?.logged_at ?? null, now)}</span>
            {b.visits[0] ? ` · ${b.visits[0].visitor_name}` : ""}
          </p>
        </div>
      </div>
      <div className="flex w-full flex-wrap items-center gap-4 sm:w-auto">
        <div className="w-full sm:w-[280px]">
          <Segmented<DisplayMode>
            label="Screen mode"
            value={h.display_mode}
            onChange={(v) => void getRepo().updateHousehold(h.id, { display_mode: v })}
            options={[{ value: "good_day", label: "Good Day" }, { value: "tough_day", label: "Tough Day" }]}
          />
        </div>
        <a className="cca-btn cca-btn--secondary" href={tabletUrl} target="_blank" rel="noreferrer">
          <Icon name="tablet" /> Open tablet
        </a>
      </div>
    </section>
  );
}

const ROLE_LABEL: Record<CircleRole, string> = { poa_admin: "Welfare PoA Admin", family: "Family Member", carer_qr: "Carer (QR only)" };

function Circle({ b }: { b: HouseholdBundle }) {
  const h = b.household;
  const people = b.members.filter((m) => m.role !== "carer_qr");
  const [link, setLink] = useState<{ name: string; link: string; emailed: boolean } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<Exclude<CircleRole, "carer_qr">>("family");

  async function invite(m: CircleMember) {
    try {
      const r = await getRepo().inviteMember(m.id);
      setLink({ name: m.name, ...r });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <section className="cca-card flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="circle-h">
      <div>
        <h2 id="circle-h" className="m-0 font-display text-[22px] font-semibold">Invite Family / PoA Admin</h2>
        <p className="m-0 mt-1 text-[15px] text-ink-2">Family see the timeline and Grab-Sheet. The Welfare PoA admin can also manage roles.</p>
      </div>

      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {people.map((m) => (
          <li key={m.id} className="cca-person flex-wrap items-center">
            <PhotoPicker member={m} canEdit />
            <div className="cca-person__main">
              <p className="cca-person__n">{m.name}{m.relationship ? ` — ${m.relationship}` : ""}</p>
              <p className="cca-person__r">{m.email ?? "No email yet"}</p>
              <div className="cca-person__tags">
                <span className="cca-tag">{ROLE_LABEL[m.role]}</span>
                <span className={`cca-tag ${m.user_id ? "cca-tag--quiet" : "cca-tag--flag"}`}>
                  {m.user_id ? "Signed in" : isSupabaseConfigured ? "Invite pending" : "Demo account"}
                </span>
                {!m.is_active ? <span className="cca-tag cca-tag--quiet">Paused</span> : null}
              </div>
            </div>
            <div className="flex w-full gap-2 sm:w-auto sm:flex-col">
              <button type="button" className="cca-btn cca-btn--secondary min-w-0 flex-1 sm:flex-none" style={{ minHeight: 48, whiteSpace: "normal" }} onClick={() => void invite(m)} disabled={!m.email}>
                <Icon name="mail" /> Invite link
              </button>
              <button
                type="button"
                className="cca-btn cca-btn--quiet min-w-0 flex-1 sm:flex-none"
                style={{ minHeight: 48, color: "var(--accent-ink)", whiteSpace: "normal", lineHeight: 1.2 }}
                onClick={() => confirm(`Remove ${m.name} from ${h.display_name}'s Care Circle? They will lose access straight away.`) && void getRepo().removeMember(m.id)}
              >
                Remove from circle
              </button>
            </div>
          </li>
        ))}
      </ul>

      {link ? (
        <div className="flex flex-col gap-2 rounded-[14px] bg-brand-tint p-4">
          <p className="m-0 text-[16px] font-bold">
            {link.emailed ? `Invite emailed to ${link.name}.` : `One-time sign-in link for ${link.name}:`}
          </p>
          {!link.emailed ? <code className="break-all font-mono text-[14px]">{link.link}</code> : null}
          {!link.emailed ? (
            <button type="button" className="cca-btn cca-btn--secondary w-fit" style={{ minHeight: 48 }} onClick={() => navigator.clipboard?.writeText(link.link)}>
              <Icon name="copy" /> Copy link
            </button>
          ) : null}
        </div>
      ) : null}
      {err ? <Notice tone="flag">{err}</Notice> : null}

      <form
        className="grid gap-4 border-t-[1.5px] border-line pt-5 md:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          const s = (k: string) => String(f.get(k) ?? "").trim();
          setBusy(true);
          setErr(null);
          try {
            const m = await getRepo().addMember({
              household_id: h.id,
              name: s("name"),
              relationship: s("relationship") || null,
              role,
              email: s("email") || null,
              phone: s("phone") || null,
            });
            form.reset();
            if (m.email) await invite(m);
          } catch (e) {
            setErr(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="First name"><input name="name" className="cc-input" required placeholder="Claire" /></Field>
        <Field label="Relationship"><input name="relationship" className="cc-input" placeholder="Sister" /></Field>
        <Field label="Email"><input name="email" type="email" className="cc-input" required placeholder="claire@example.com" /></Field>
        <Field label="Phone (for the Grab-Sheet)"><input name="phone" type="tel" className="cc-input" placeholder="07700 900456" /></Field>
        <div className="md:col-span-2">
          <span className="cca-label">Role</span>
          <Segmented<Exclude<CircleRole, "carer_qr">>
            label="Role"
            value={role}
            onChange={setRole}
            options={[{ value: "family", label: "Family Member" }, { value: "poa_admin", label: "Welfare PoA Admin" }]}
          />
        </div>
        <button type="submit" className="cca-btn cca-btn--primary md:col-span-2" disabled={busy}>
          <Icon name="send" /> {busy ? "Adding…" : "Add and create invite"}
        </button>
      </form>
    </section>
  );
}

function Roster({ b }: { b: HouseholdBundle }) {
  const carers = b.members.filter((m) => m.role === "carer_qr");
  const [name, setName] = useState("");
  return (
    <section className="cca-card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="roster-h">
      <div>
        <h2 id="roster-h" className="m-0 font-display text-[22px] font-semibold">Carer quick-pick roster</h2>
        <p className="m-0 mt-1 text-[15px] text-ink-2">
          First names shown as chips on the cupboard card. Carers never need a login.
        </p>
      </div>
      {carers.length ? (
        <div>
          {carers.map((c) => (
            <SettingRow
              key={c.id}
              lead={<PhotoPicker member={c} canEdit size={52} />}
              title={`${c.name} — ${c.relationship ?? "Care Team"}`}
              sub={c.is_active ? "Shown on the card. Their photo shows on the tablet after a visit." : "Hidden from the card"}
            >
              <Switch label={`Show ${c.name} on the card`} checked={c.is_active} onChange={(v) => void getRepo().setMemberActive(c.id, v)} />
              <button type="button" className="cca-btn cca-btn--quiet" onClick={() => confirm(`Remove ${c.name} from the carer card?`) && void getRepo().removeMember(c.id)} aria-label={`Remove ${c.name} from the carer card`}>
                <Icon name="x" />
              </button>
            </SettingRow>
          ))}
        </div>
      ) : (
        <p className="m-0 text-[15px] text-ink-2">No carers listed. Visitors can still choose &ldquo;Neighbour&rdquo;.</p>
      )}
      <form
        className="flex gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await getRepo().addMember({ household_id: b.household.id, name: name.trim(), relationship: "Care Team", role: "carer_qr", email: null, phone: null });
          setName("");
        }}
      >
        <input className="cc-input min-w-0 flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Carer's first name" aria-label="Carer's first name" maxLength={30} />
        <button type="submit" className="cca-btn cca-btn--secondary"><Icon name="plus" /> Add</button>
      </form>
    </section>
  );
}

const MAX_CUSTOM = 8;

/** Extra quick updates for this household's carer page, on top of the built-in four. */
function QuickUpdates({ b }: { b: HouseholdBundle }) {
  const h = b.household;
  const list = h.custom_updates ?? [];
  const [label, setLabel] = useState("");
  const [line, setLine] = useState("");
  const [shopping, setShopping] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async (next: CustomUpdate[]) => {
    setErr(null);
    try {
      await getRepo().updateHousehold(h.id, { custom_updates: next });
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save.");
      return false;
    }
  };
  const taken = (l: string) => [...QUICK_UPDATES, ...list.map((u) => u.label)].some((x) => x.toLowerCase() === l.toLowerCase());

  return (
    <section className="cca-card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="qu-h">
      <div>
        <h2 id="qu-h" className="m-0 font-display text-[22px] font-semibold">Carer quick updates</h2>
        <p className="m-0 mt-1 text-[15px] text-ink-2">
          What carers can tick at a visit. The first four are always there; add any this home needs.
        </p>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Always included">
        {QUICK_UPDATES.map((c) => (
          <li key={c} className="inline-flex min-h-10 items-center rounded-full bg-surface px-4 text-[15px] font-semibold text-ink-2">
            {c}
            {SHOPPING_CHIPS.has(c) ? <span className="ml-2 text-[13px] text-accent-ink">To buy</span> : null}
          </li>
        ))}
      </ul>
      {list.length ? (
        <div>
          {list.map((u) => (
            <SettingRow
              key={u.label}
              title={u.label}
              sub={[u.shopping ? "Family see it as something to buy." : null, u.tablet_line ? `${h.display_name}\u2019s screen says: \u201c${u.tablet_line}\u201d` : `Not shown on ${h.display_name}\u2019s screen.`].filter(Boolean).join(" ")}
            >
              <button
                type="button"
                className="cca-btn cca-btn--quiet"
                aria-label={`Remove ${u.label}`}
                onClick={() => confirm(`Remove \u201c${u.label}\u201d from the carer page?`) && void save(list.filter((x) => x.label !== u.label))}
              >
                <Icon name="x" />
              </button>
            </SettingRow>
          ))}
        </div>
      ) : null}
      {list.length < MAX_CUSTOM ? (
        <form
          className="flex flex-col gap-3 border-t border-line pt-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const l = label.trim().replace(/\s+/g, " ");
            if (!l) return;
            if (taken(l)) return setErr(`\u201c${l}\u201d is already on the list.`);
            const ok = await save([...list, { label: l, tablet_line: line.trim() || null, shopping }]);
            if (ok) {
              setLabel("");
              setLine("");
              setShopping(false);
            }
          }}
        >
          <p className="m-0 text-[16px] font-bold">Add a quick update</p>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="What the carer taps" hint="Short, like the others.">
              <input className="cc-input" value={label} onChange={(e) => { setLabel(e.target.value); setErr(null); }} placeholder="e.g. Bed Changed" maxLength={30} required />
            </Field>
            <Field label={`What ${h.display_name}\u2019s screen says (optional)`} hint="Leave empty to keep it off the screen.">
              <input className="cc-input" value={line} onChange={(e) => setLine(e.target.value)} placeholder="e.g. Fresh sheets on your bed." maxLength={80} />
            </Field>
          </div>
          <SettingRow title="Something to buy" sub="Shows to the family as a reminder to pick some up, like Low on Milk.">
            <Switch label="Something to buy" checked={shopping} onChange={setShopping} />
          </SettingRow>
          {err ? <Notice tone="flag">{err}</Notice> : null}
          <button type="submit" className="cca-btn cca-btn--secondary w-fit"><Icon name="plus" /> Add update</button>
        </form>
      ) : (
        <p className="m-0 text-[15px] text-ink-2">That&rsquo;s the most a carer page can hold. Remove one to add another.</p>
      )}
    </section>
  );
}

function GrabSheet({ b }: { b: HouseholdBundle }) {
  const s = b.sheet;
  const [editing, setEditing] = useState(false);
  return (
    <section className="cca-card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="gs-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="gs-h" className="m-0 font-display text-[22px] font-semibold">Emergency Grab-Sheet</h2>
        {!editing ? (
          <button type="button" className="cca-btn cca-btn--secondary" style={{ minHeight: 48 }} onClick={() => setEditing(true)}>
            <Icon name="pencil" /> {s ? "Edit" : "Set up"}
          </button>
        ) : null}
      </div>
      {editing ? (
        <GrabSheetForm householdId={b.household.id} name={b.household.display_name} sheet={s} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
      ) : !s ? (
        <p className="m-0 text-ink-2">Not set up yet.</p>
      ) : (
        <dl className="m-0 grid gap-3 text-[16px] md:grid-cols-2">
          <div><dt className="cca-gs-k">New tonight</dt><dd className="m-0">{s.acute_alert || "Nothing new"}</dd></div>
          <div><dt className="cca-gs-k">Baseline</dt><dd className="m-0">{s.baseline_summary || "—"}</dd></div>
          <div><dt className="cca-gs-k">Critical medication</dt><dd className="m-0">{s.critical_meds.map((m) => m.name).join(", ") || "None recorded"}</dd></div>
          <div><dt className="cca-gs-k">Allergies</dt><dd className="m-0">{s.allergies.join(", ") || "None known"}</dd></div>
          <div><dt className="cca-gs-k">Health &amp; Welfare LPA</dt><dd className="m-0">{s.lpa_holder || "—"}</dd></div>
          <div><dt className="cca-gs-k">GP surgery / agency</dt><dd className="m-0 font-mono text-[15px]">{s.gp_phone || "—"} / {s.agency_phone || "—"}</dd></div>
        </dl>
      )}
    </section>
  );
}

function QrManagement({ b, origin }: { b: HouseholdBundle; origin: string }) {
  const h = b.household;
  const [rotated, setRotated] = useState(false);
  const url = useRoomLink(`${origin}/v/${h.slug}`);
  const tabletUrl = useRoomLink(`${origin}/tablet?t=${h.tablet_token}`);

  return (
    <aside className="flex min-w-0 flex-col gap-6">
      <section className="cca-card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="qr-h">
        <h2 id="qr-h" className="no-print m-0 font-display text-[22px] font-semibold">Carer QR card</h2>
        <div className="no-print">
          <SettingRow title="Write-only QR access" sub={h.qr_active ? "Carers can log visits with the card." : "The card is switched off. Scans show a polite notice."}>
            <Switch label="Write-only QR access" checked={h.qr_active} onChange={(v) => void getRepo().updateHousehold(h.id, { qr_active: v })} />
          </SettingRow>
        </div>
        {origin ? <QrCard url={url} name={h.display_name} active={h.qr_active} /> : null}
        <div className="no-print grid grid-cols-2 gap-4">
          <button type="button" className="cca-btn cca-btn--primary" onClick={() => window.print()}><Icon name="print" /> Print card</button>
          <button type="button" className="cca-btn cca-btn--secondary" onClick={() => navigator.clipboard?.writeText(url)}><Icon name="copy" /> Copy link</button>
        </div>
        <button
          type="button"
          className="no-print cca-btn cca-btn--secondary cca-btn--block"
          onClick={async () => {
            if (!confirm("Issue a new card? The old card stops working at once. Family logins are not affected.")) return;
            await getRepo().rotateQr(h.id);
            setRotated(true);
          }}
        >
          <Icon name="refresh" /> Lost card? Rotate QR code
        </button>
        {rotated ? <div className="no-print"><Notice>New card issued. Print it and replace the old one.</Notice></div> : null}
      </section>

      <section className="cca-card no-print flex flex-col items-center gap-3 p-6 text-center" aria-labelledby="tab-h">
        <h2 id="tab-h" className="m-0 font-display text-[20px] font-semibold">Pair the living-room tablet</h2>
        <p className="m-0 text-[15px] text-ink-2">Scan with the tablet&rsquo;s camera, then add it to the home screen and lock it in Guided Access or Fully Kiosk.</p>
        {origin ? <QRCodeSVG value={tabletUrl} size={140} marginSize={0} fgColor="#1E1926" title={`QR code to pair ${h.display_name}'s tablet`} role="img" aria-label={`QR code to pair ${h.display_name}'s tablet`} /> : null}
        <code className="break-all font-mono text-[14px] text-ink-2">{tabletUrl}</code>
        <p className="m-0 text-[14px] text-ink-2">Keep this link private: it shows {h.display_name}&rsquo;s screen.</p>
      </section>
    </aside>
  );
}
