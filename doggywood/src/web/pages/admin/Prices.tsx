// The owner's own prices, sizes, hours and policy. Each part saves by itself,
// and nothing here touches a visit that's already booked.
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatDuration, formatTime } from "../../../shared/calendar";
import { parsePounds } from "../../../shared/format";
import { formatMoney, planDuration, priceFor } from "../../../shared/scheduling";
import { offered, packageCategories, sizeRange, standardWording, type AddOn, type DogSize, type PackageCategory, type SalonSettings, type ServicePackage } from "../../../shared/settings";
import type { Groomer } from "../../../shared/types";
import { patch, post } from "../../api";
import { ErrorText, Modal, Notice, SkeletonRows, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { AdminLayout } from "./AdminLayout";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const pounds = (p: number) => (p / 100).toFixed(p % 100 ? 2 : 0);
/** Whole numbers only. Anything else goes to the server as null, which says what's wrong. */
const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : null);

type Editing =
  | { kind: "package"; row?: ServicePackage }
  | { kind: "addOn"; row?: AddOn }
  | { kind: "size"; row?: DogSize }
  | { kind: "matting" }
  | null;

export function Prices() {
  const { refreshSalon, toast } = useSession();
  const { data, error, reload } = useLoad<{ salon: SalonSettings }>("/admin/settings");
  const team = useLoad<{ groomers: Groomer[] }>("/admin/groomers");
  const [editing, setEditing] = useState<Editing>(null);
  const [outside, setOutside] = useState(0);
  const saved = async (msg: string) => {
    setEditing(null);
    toast(msg);
    await Promise.all([reload(), refreshSalon()]);
  };
  const s = data?.salon;
  if (!s) return <AdminLayout title="Services & prices"><ErrorText error={error} />{!error && <SkeletonRows n={5} h={72} />}</AdminLayout>;

  const groomers = (team.data?.groomers ?? []).filter((g) => g.active);
  /** Say so when nobody on the team could do it, because then nobody can book it. */
  const nobody = (skills: string[] = []) => !!team.data && skills.length > 0 && !groomers.some((g) => skills.every((k) => g.skills.includes(k)));
  const skillNames = (ids: string[] = []) => s.skills.filter((k) => ids.includes(k.id)).map((k) => k.label).join(" and ");
  const biggest = offered(s.sizes).slice(-1)[0];
  const example = offered(s.packages).find((p) => p.sizeScales);
  const big = { size: biggest.id, temperament: [], coat: "good" as const };

  return (
    <AdminLayout title="Services & prices">
      <p className="sub1">Changes show to clients straight away. Visits already booked keep the price, time and cancellation terms they were booked on.</p>
      <section className="dw-card">
        <label className="dw-check">
          <input type="checkbox" checked={!s.pricesConfirmed} onChange={async (e) => { const guide = e.target.checked; try { await patch("/admin/settings", { pricesConfirmed: !guide }); await saved(guide ? "Prices now show as a guide" : "Prices now show as confirmed"); } catch (x) { toast((x as Error).message); } }} />
          <span>These prices are a guide for now<span className="sub2" style={{ display: "block" }}>Clients see “from £45” and “estimate”. Untick it when your prices are settled.</span></span>
        </label>
      </section>

      <div className="cols-even">
        <div className="stack">
          <section className="dw-card" aria-labelledby="packages">
            <Head id="packages" title="Packages" onAdd={() => setEditing({ kind: "package" })} add="+ New package" />
            {s.packages.map((p) => (
              <Row key={p.id} name={p.name} off={p.off} price={formatMoney(p.basePrice)} onEdit={() => setEditing({ kind: "package", row: p })} warn={!p.off && nobody(p.requiresSkills)}>
                {formatDuration(p.durationMin)}{p.sizeScales ? " · more for bigger dogs" : ""}{p.requiresSkills?.length ? ` · needs ${skillNames(p.requiresSkills)}` : ""}
              </Row>
            ))}
          </section>
          <section className="dw-card" aria-labelledby="addons">
            <Head id="addons" title="Extras" onAdd={() => setEditing({ kind: "addOn" })} add="+ New extra" />
            <p className="sub2">Clients can add these to any package when they book.</p>
            {s.addOns.map((a) => (
              <Row key={a.id} name={a.name} off={a.off} price={formatMoney(a.price)} onEdit={() => setEditing({ kind: "addOn", row: a })}>
                {a.durationMin ? `adds ${formatDuration(a.durationMin)}` : "no extra time"}
              </Row>
            ))}
            {!s.addOns.length && <p className="sub2">None yet.</p>}
          </section>
        </div>

        <div className="stack">
          <section className="dw-card" aria-labelledby="sizes">
            <Head id="sizes" title="Dog sizes and coats" onAdd={() => setEditing({ kind: "size" })} add="+ New size" />
            {example && (
              <p className="sub2">For example: {example.name} for {biggest.label.toLowerCase()} dogs is {formatMoney(priceFor(s, example.id, big).total)} and takes {formatDuration(planDuration(s, example.id, big).groomMin)}.</p>
            )}
            {s.sizes.map((z) => (
              <Row key={z.id} name={z.label} off={z.off} price={z.extraPrice ? `+${formatMoney(z.extraPrice)}` : "No extra"} onEdit={() => setEditing({ kind: "size", row: z })} warn={!z.off && !!z.needsSkill && nobody([z.needsSkill])}>
                {z.off ? `from ${z.fromKg}kg` : sizeRange(s, z)}{z.extraMin ? ` · adds ${formatDuration(z.extraMin)}` : ""}{z.needsSkill && skillNames([z.needsSkill]) ? ` · needs ${skillNames([z.needsSkill])}` : ""}
              </Row>
            ))}
            <Row name="Matted coat" price={`+${formatMoney(s.matting.price)}`} onEdit={() => setEditing({ kind: "matting" })}>
              any size{s.matting.minutes ? ` · adds ${formatDuration(s.matting.minutes)}` : ""} · confirmed at drop-off
            </Row>
          </section>
          <PolicyCard key={JSON.stringify(s.policy)} s={s} onSaved={() => saved("Saved. New bookings are made on these terms.")} />
          <HoursCard key={JSON.stringify(s.hours)} s={s} outside={outside} onSaved={(n) => { setOutside(n); saved("Opening hours saved"); }} />
        </div>
      </div>

      {editing?.kind === "package" && <PackageModal s={s} row={editing.row} nobody={nobody} onClose={() => setEditing(null)} onSaved={() => saved("Package saved")} />}
      {editing?.kind === "addOn" && <AddOnModal row={editing.row} onClose={() => setEditing(null)} onSaved={() => saved("Extra saved")} />}
      {editing?.kind === "size" && <SizeModal s={s} row={editing.row} nobody={nobody} onClose={() => setEditing(null)} onSaved={() => saved("Size saved")} />}
      {editing?.kind === "matting" && <MattingModal s={s} onClose={() => setEditing(null)} onSaved={() => saved("Saved")} />}
    </AdminLayout>
  );
}

function Head({ id, title, add, onAdd }: { id: string; title: string; add: string; onAdd: () => void }) {
  return (
    <div className="row row--between wrap">
      <h2 id={id} className="h6">{title}</h2>
      <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={onAdd}>{add}</button>
    </div>
  );
}

function Row({ name, price, off, warn, onEdit, children }: { name: string; price: string; off?: boolean; warn?: boolean; onEdit: () => void; children: ReactNode }) {
  return (
    <div className={`dw-post dw-post--line${off ? " dw-post--off" : ""}`}>
      <span className="dw-post__text">{name}<span>{children}</span>{warn && <b className="dw-tag dw-tag--mini dw-tag--error" style={{ alignSelf: "flex-start", marginTop: 4 }}>Nobody can do this yet</b>}</span>
      <span className="dw-post__actions">
        {off ? <span className="dw-tag dw-tag--mini dw-tag--outline">Not offered</span> : <b className="tnum">{price}</b>}
        <button className="dw-btn dw-btn--outline dw-btn--sm" aria-label={`Edit ${name}`} onClick={onEdit}>Edit</button>
      </span>
    </div>
  );
}

function Money({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="dw-field">{label}
      <span className="dw-input-group"><span className="dw-prefix">£</span><input className="dw-input" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} /></span>
    </label>
  );
}
function Amount({ label, unit, value, onChange }: { label: string; unit: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="dw-field">{label}
      <span className="input-suffix"><input className="dw-input" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} /><span aria-hidden="true">{unit}</span></span>
    </label>
  );
}

/** Saving with one error message underneath, shared by every form on the page. */
function useSave(onSaved: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (send: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await send();
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return { error, busy, save };
}
const send = (list: string, id: string | undefined, body: unknown) => (id ? patch(`/admin/settings/${list}/${id}`, body) : post(`/admin/settings/${list}`, body));

const NobodyNotice = () => <Notice>Nobody on the team has that skill yet, so clients couldn't book this. Tick it for somebody under <Link to="/admin/groomers">Groomers</Link>.</Notice>;

function PackageModal({ s, row, nobody, onClose, onSaved }: { s: SalonSettings; row?: ServicePackage; nobody: (skills?: string[]) => boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: row?.name ?? "", category: row?.category ?? ("full_groom" as PackageCategory), price: row ? pounds(row.basePrice) : "", minutes: row ? String(row.durationMin) : "", description: row?.description ?? "", sizeScales: row?.sizeScales ?? true, requiresSkills: row?.requiresSkills ?? [], on: !row?.off });
  const { error, busy, save } = useSave(onSaved);
  const toggle = (id: string) => setF({ ...f, requiresSkills: f.requiresSkills.includes(id) ? f.requiresSkills.filter((x) => x !== id) : [...f.requiresSkills, id] });
  return (
    <Modal title={row ? `Edit ${row.name}` : "New package"} onClose={onClose}>
      <label className="dw-field">Name<input className="dw-input" maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <div className="grid-2">
        <Money label="Price" value={f.price} onChange={(price) => setF({ ...f, price })} />
        <Amount label="Takes" unit="min" value={f.minutes} onChange={(minutes) => setF({ ...f, minutes })} />
      </div>
      <label className="dw-check"><input type="checkbox" checked={f.sizeScales} onChange={(e) => setF({ ...f, sizeScales: e.target.checked })} />Bigger dogs cost more and take longer</label>
      <label className="dw-field">What's included<textarea className="dw-input dw-textarea" rows={2} maxLength={160} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <label className="dw-field">Kind of groom (for its tab and photo)
        <select className="dw-input select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as PackageCategory })}>{packageCategories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
      </label>
      {s.skills.length > 0 && (
        <div className="stack-sm">
          <span className="label">Only book it with a groomer who has</span>
          <div className="row wrap" style={{ gap: 8 }}>{s.skills.map((k) => <button key={k.id} type="button" className="dw-chip" aria-pressed={f.requiresSkills.includes(k.id)} onClick={() => toggle(k.id)}>{k.label}</button>)}</div>
          {nobody(f.requiresSkills) && <NobodyNotice />}
        </div>
      )}
      <label className="dw-check"><input type="checkbox" checked={f.on} onChange={(e) => setF({ ...f, on: e.target.checked })} />Clients can book this</label>
      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" disabled={busy} onClick={() => save(() => send("packages", row?.id, { name: f.name, category: f.category, basePrice: parsePounds(f.price), durationMin: whole(f.minutes), description: f.description, sizeScales: f.sizeScales, requiresSkills: f.requiresSkills, off: !f.on }))}>Save package</button>
    </Modal>
  );
}

function AddOnModal({ row, onClose, onSaved }: { row?: AddOn; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: row?.name ?? "", price: row ? pounds(row.price) : "", minutes: row ? String(row.durationMin) : "0", on: !row?.off });
  const { error, busy, save } = useSave(onSaved);
  return (
    <Modal title={row ? `Edit ${row.name}` : "New extra"} onClose={onClose}>
      <label className="dw-field">Name<input className="dw-input" maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <div className="grid-2">
        <Money label="Price" value={f.price} onChange={(price) => setF({ ...f, price })} />
        <Amount label="Extra time" unit="min" value={f.minutes} onChange={(minutes) => setF({ ...f, minutes })} />
      </div>
      <label className="dw-check"><input type="checkbox" checked={f.on} onChange={(e) => setF({ ...f, on: e.target.checked })} />Clients can add this</label>
      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" disabled={busy} onClick={() => save(() => send("add-ons", row?.id, { name: f.name, price: parsePounds(f.price), durationMin: whole(f.minutes), off: !f.on }))}>Save extra</button>
    </Modal>
  );
}

function SizeModal({ s, row, nobody, onClose, onSaved }: { s: SalonSettings; row?: DogSize; nobody: (skills?: string[]) => boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ label: row?.label ?? "", fromKg: row ? String(row.fromKg) : "", price: row ? pounds(row.extraPrice) : "", minutes: row ? String(row.extraMin) : "0", needsSkill: s.skills.some((k) => k.id === row?.needsSkill) ? row!.needsSkill! : "", on: !row?.off });
  const { error, busy, save } = useSave(onSaved);
  const kg = /^\d+(\.\d)?$/.test(f.fromKg.trim()) ? Number(f.fromKg) : null;
  return (
    <Modal title={row ? `Edit ${row.label}` : "New size"} onClose={onClose}>
      <div className="grid-2">
        <label className="dw-field">Name<input className="dw-input" maxLength={20} placeholder="e.g. Extra large" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} /></label>
        <Amount label="Starts at" unit="kg" value={f.fromKg} onChange={(fromKg) => setF({ ...f, fromKg })} />
        <Money label="Extra price" value={f.price} onChange={(price) => setF({ ...f, price })} />
        <Amount label="Extra time" unit="min" value={f.minutes} onChange={(minutes) => setF({ ...f, minutes })} />
      </div>
      <p className="sub2">It runs up to where the next size starts. Dogs already on file keep their size until you change it on their record.</p>
      <label className="dw-field">Only book them with a groomer who has
        <select className="dw-input select" value={f.needsSkill} onChange={(e) => setF({ ...f, needsSkill: e.target.value })}>
          <option value="">Any groomer</option>
          {s.skills.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </label>
      {f.needsSkill && nobody([f.needsSkill]) && <NobodyNotice />}
      <label className="dw-check"><input type="checkbox" checked={f.on} onChange={(e) => setF({ ...f, on: e.target.checked })} />Use this size</label>
      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" disabled={busy} onClick={() => save(() => send("sizes", row?.id, { label: f.label, fromKg: kg, extraPrice: parsePounds(f.price), extraMin: whole(f.minutes), needsSkill: f.needsSkill, off: !f.on }))}>Save size</button>
    </Modal>
  );
}

function MattingModal({ s, onClose, onSaved }: { s: SalonSettings; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ price: pounds(s.matting.price), minutes: String(s.matting.minutes) });
  const { error, busy, save } = useSave(onSaved);
  return (
    <Modal title="Matted coats" onClose={onClose}>
      <div className="grid-2">
        <Money label="Extra price" value={f.price} onChange={(price) => setF({ ...f, price })} />
        <Amount label="Extra time" unit="min" value={f.minutes} onChange={(minutes) => setF({ ...f, minutes })} />
      </div>
      <p className="sub2">Clients are told it's confirmed at drop-off, before you start.</p>
      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" disabled={busy} onClick={() => save(() => patch("/admin/settings", { matting: { price: parsePounds(f.price), minutes: whole(f.minutes) } }))}>Save</button>
    </Modal>
  );
}

function PolicyCard({ s, onSaved }: { s: SalonSettings; onSaved: () => void }) {
  const [f, setF] = useState(() => ({ ...s.policy, amount: pounds(s.policy.depositAmount), notice: String(s.policy.cancellationHours) }));
  const { error, busy, save } = useSave(onSaved);
  const numbers = (x: typeof f) => ({ depositEnabled: x.depositEnabled, depositAmount: parsePounds(x.amount), cancellationHours: whole(x.notice), keepDeposit: x.keepDeposit });
  const standard = (x: typeof f) => standardWording({ ...numbers(x), depositAmount: 0, cancellationHours: whole(x.notice) ?? s.policy.cancellationHours });
  // The standard wording follows the numbers. Her own wording is left alone.
  const change = (p: Partial<typeof f>) => setF((x) => { const next = { ...x, ...p }; return x.wording === standard(x) ? { ...next, wording: standard(next) } : next; });
  const own = f.wording !== standard(f);
  const body = { ...numbers(f), wording: f.wording };
  const { wording, ...n } = s.policy;
  const changed = JSON.stringify({ ...n, wording }) !== JSON.stringify({ depositEnabled: body.depositEnabled, depositAmount: body.depositAmount, cancellationHours: body.cancellationHours, keepDeposit: body.keepDeposit, wording: body.wording });
  return (
    <section className="dw-card stack" aria-labelledby="policy">
      <h2 id="policy" className="h6">Deposit and cancellations</h2>
      <label className="dw-check"><input type="checkbox" checked={f.depositEnabled} onChange={(e) => change({ depositEnabled: e.target.checked })} />Ask for a deposit</label>
      <div className="grid-2">
        {f.depositEnabled && <Money label="Deposit" value={f.amount} onChange={(amount) => change({ amount })} />}
        <Amount label="Notice to cancel or move" unit="hours" value={f.notice} onChange={(notice) => change({ notice })} />
      </div>
      {f.depositEnabled && <label className="dw-check"><input type="checkbox" checked={f.keepDeposit} onChange={(e) => change({ keepDeposit: e.target.checked })} />Keep it if they cancel late or don't turn up</label>}
      <label className="dw-field">What clients agree to<textarea className="dw-input dw-textarea" rows={6} maxLength={400} value={f.wording} onChange={(e) => setF({ ...f, wording: e.target.value })} /></label>
      {own && !f.wording.includes(f.notice.trim()) && <Notice>Your wording doesn't mention {f.notice.trim() || "the"} hours. Check that it matches.</Notice>}
      {own && <button className="link-btn" style={{ alignSelf: "flex-start" }} onClick={() => setF({ ...f, wording: standard(f) })}>Use the standard wording</button>}
      <ErrorText error={error} />
      <button className="dw-btn" disabled={busy || !changed} onClick={() => save(() => patch("/admin/settings", { policy: body }))}>Save</button>
    </section>
  );
}

function HoursCard({ s, outside, onSaved }: { s: SalonSettings; outside: number; onSaved: (outside: number) => void }) {
  const [h, setH] = useState(s.hours);
  const { error, busy, save } = useSave(() => {});
  const times = Array.from({ length: 33 }, (_, i) => 360 + i * 30); // 06:00 to 22:00
  const saveHours = () => save(async () => onSaved((await patch<{ affectedBookings: number }>("/admin/settings", { hours: h })).affectedBookings));
  return (
    <section className="dw-card stack" aria-labelledby="hours">
      <h2 id="hours" className="h6">Opening hours</h2>
      <div className="row wrap" style={{ gap: 8 }} role="group" aria-label="Days you open">
        {DAYS.map((d, i) => <button key={d} type="button" className="dw-chip" aria-pressed={h.days.includes(i + 1)} onClick={() => setH({ ...h, days: h.days.includes(i + 1) ? h.days.filter((x) => x !== i + 1) : [...h.days, i + 1].sort() })}>{d}</button>)}
      </div>
      <div className="grid-2">
        <label className="dw-field">Opens<select className="dw-input select" value={h.openMin} onChange={(e) => setH({ ...h, openMin: Number(e.target.value) })}>{times.slice(0, -2).map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}</select></label>
        <label className="dw-field">Closes<select className="dw-input select" value={h.closeMin} onChange={(e) => setH({ ...h, closeMin: Number(e.target.value) })}>{times.slice(2).map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}</select></label>
      </div>
      <p className="sub2">Weekends are always closed. Each groomer has their own hours too, under <Link to="/admin/groomers">Groomers</Link>, so change theirs if you open earlier or later. One-off closures are in <Link to="/admin/settings">Settings</Link>.</p>
      {outside > 0 && <Notice>{outside} visit{outside === 1 ? " is" : "s are"} already booked outside these hours. They still stand: move or cancel {outside === 1 ? "it" : "them"} from the <Link to="/admin/calendar">calendar</Link>.</Notice>}
      <ErrorText error={error} />
      <button className="dw-btn" disabled={busy || JSON.stringify(h) === JSON.stringify(s.hours)} onClick={saveHours}>Save hours</button>
    </section>
  );
}
