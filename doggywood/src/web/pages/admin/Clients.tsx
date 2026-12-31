// Client records: search, the client card (contact, notes, dogs, visits),
// add and edit clients and dogs, and book from the record.
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { formatDate, formatTime, salonNow } from "../../../shared/calendar";
import { dogPhoto } from "../../../shared/breeds";
import { formatPhone } from "../../../shared/format";
import { formatMoney } from "../../../shared/scheduling";
import { statusLabels } from "../../../shared/status";
import { inTheSalon } from "../../../shared/removal";
import { choices, groomLabel, offered, sizeLabel } from "../../../shared/settings";
import { temperamentTags } from "../../../shared/tenant";
import type { Client, Dog, Groomer, SizeTier, Temperament } from "../../../shared/types";
import { del, patch, post } from "../../api";
import { useConfirm } from "../../components/confirm";
import { ErrorText, Modal, SkeletonRows, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { AdminLayout } from "./AdminLayout";
import { payLine } from "./Calendar";
import { NewBookingModal } from "./NewBooking";

export function ClientsList() {
  const nav = useNavigate();
  const { toast, gone } = useSession();
  const { data, reload } = useLoad<{ clients: any[] }>("/admin/clients");
  const clients = useMemo(() => data?.clients.filter((c) => !gone.includes(c.id)), [data, gone]);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase().replace(/\s+/g, "");
    const all = clients ?? [];
    if (!term) return all;
    return all.filter((c) => `${c.firstName}${c.lastName}${c.mobile}${formatPhone(c.mobile)}${c.email ?? ""}${c.dogs.map((d: any) => d.name + d.breed).join("")}`.toLowerCase().replace(/\s+/g, "").includes(term));
  }, [q, clients]);

  return (
    <AdminLayout title="Clients" action={<button className="dw-btn dw-btn--sm" onClick={() => setAdding(true)}>+ Add client</button>}>
      <label className="dw-search" style={{ maxWidth: 520 }}>
        <span className="sr-only">Search clients</span>
        <input placeholder="Search by name, mobile or dog" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <p className="sub2">{clients ? `${rows.length} of ${clients.length} clients` : "Loading clients…"}</p>
      {!clients && <SkeletonRows n={5} h={76} />}
      <div className="client-list">
        {rows.map((c) => (
          <Link key={c.id} to={`/admin/clients/${c.id}`} className="client-row">
            <span className="client-row__dogs" aria-hidden="true">
              {c.dogs.slice(0, 3).map((d: any) => <img key={d.id} src={dogPhoto(d)} alt="" />)}
            </span>
            <span className="client-row__main">
              <b>{c.firstName} {c.lastName}</b>
              <small>{c.dogs.map((d: any) => d.name).join(", ") || "No dogs yet"} · {formatPhone(c.mobile)}</small>
            </span>
            <span className="client-row__meta">
              {c.nextVisit ? <>Next {formatDate(c.nextVisit)}</> : c.lastVisit ? <>Last {formatDate(c.lastVisit)}</> : "New"}
            </span>
          </Link>
        ))}
      </div>
      {adding && <ClientModal onClose={() => setAdding(false)} onDone={(cl) => { setAdding(false); toast("Client added"); reload(); nav(`/admin/clients/${cl.id}`); }} />}
    </AdminLayout>
  );
}

export function ClientDetail() {
  const { id } = useParams();
  const { toast, salon, undoable } = useSession();
  const nav = useNavigate();
  const confirm = useConfirm();
  const { data, reload, error } = useLoad<{ client: Client; dogs: Dog[]; bookings: any[] }>(`/admin/clients/${id}`, [id]);
  const groomers = useLoad<{ groomers: Groomer[] }>("/admin/groomers");
  const [editing, setEditing] = useState(false);
  const [dogEdit, setDogEdit] = useState<Dog | "new" | null>(null);
  const [booking, setBooking] = useState<string | null>(null);
  const c = data?.client;
  const today = salonNow().date;
  const upcoming = (data?.bookings ?? []).filter((b) => b.date >= today && b.status === "booked").reverse();
  const history = (data?.bookings ?? []).filter((b) => !(b.date >= today && b.status === "booked"));

  const removeDog = async (d: Dog) => {
    setDogEdit(null);
    const coming = upcoming.filter((b) => b.dogId === d.id).length;
    const ok = await confirm({
      title: `Remove ${d.name}?`,
      body: (
        <>
          {d.name} will come off {c?.firstName}'s record and out of the booking lists.{" "}
          {coming ? <b>{coming === 1 ? "Their upcoming booking" : `Their ${coming} upcoming bookings`} will be cancelled, without texting {c?.firstName}. </b> : null}
          Past visits stay in the history.
        </>
      ),
      confirmLabel: `Remove ${d.name}`,
      cancelLabel: "Keep",
    });
    if (!ok) return;
    try {
      const r = await del<{ cancelledBookings: number }>(`/admin/dogs/${d.id}`);
      toast(r.cancelledBookings ? `${d.name} removed and ${r.cancelledBookings} booking${r.cancelledBookings === 1 ? "" : "s"} cancelled` : `${d.name} removed`);
      reload();
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const here = (data?.bookings ?? []).find(inTheSalon);
  const removeClient = async () => {
    if (!c) return;
    const name = `${c.firstName} ${c.lastName}`.trim();
    const dogNames = data!.dogs.map((d) => d.name);
    const deposits = upcoming.filter((b) => b.depositPaid).reduce((s, b) => s + b.price.deposit, 0);
    const ok = await confirm({
      title: `Remove ${name} for good?`,
      body: (
        <div className="stack-sm">
          <p>Their name, number, email, notes and messages are erased{dogNames.length ? `, and so ${dogNames.length === 1 ? "is" : "are"} ${dogNames.length > 1 ? `${dogNames.slice(0, -1).join(", ")} and ${dogNames[dogNames.length - 1]}` : dogNames[0]}` : ""}.</p>
          {!!upcoming.length && <p><b>{upcoming.length === 1 ? "Their upcoming visit" : `Their ${upcoming.length} upcoming visits`} will be cancelled.</b> Nobody is texted.{deposits ? ` They've paid ${formatMoney(deposits)} in deposits for ${upcoming.length === 1 ? "it" : "those"}, which you'll owe them back.` : ""}</p>}
          <p>Past visits stay in your takings and reports as “Removed client”.</p>
          <p className="sub2">Backups you've already downloaded still have them in, and so does anything already on Facebook.</p>
        </div>
      ),
      confirmLabel: "Remove for good",
      cancelLabel: "Keep them",
    });
    if (!ok) return;
    undoable({ id: c.id, message: `Removing ${name}`, done: `${name} has been removed`, undone: `${name} is staying`, run: (leaving) => del(`/admin/clients/${c.id}`, leaving) });
    nav("/admin/clients");
  };

  return (
    <AdminLayout title={c ? `${c.firstName} ${c.lastName}` : "Client"} action={<Link to="/admin/clients" className="dw-btn dw-btn--outline dw-btn--sm">All clients</Link>}>
      <ErrorText error={error} />
      {c && (
        <div className="cols">
          <section className="dw-card stack">
            <div className="row row--between wrap" style={{ gap: 8 }}>
              <h2 className="h6">Contact</h2>
              <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setEditing(true)}>Edit</button>
            </div>
            <div className="row wrap" style={{ gap: 8 }}>
              <a className="dw-btn dw-btn--sm" href={`tel:${c.mobile}`}>Call {formatPhone(c.mobile)}</a>
              <a className="dw-btn dw-btn--outline dw-btn--sm" href={`sms:${c.mobile}`}>Text</a>
              {c.email && <a className="dw-btn dw-btn--outline dw-btn--sm" href={`mailto:${c.email}`}>Email</a>}
            </div>
            {c.email && <p className="sub2">{c.email}</p>}
            <div>
              <h3 className="h7">Salon notes</h3>
              <p className="sub1" style={{ whiteSpace: "pre-wrap" }}>{c.notes || <span className="sub2">None yet. Only staff see these.</span>}</p>
            </div>
            <p className="sub2">Client since {formatDate(c.createdAt.slice(0, 10), true)}</p>
            {here
              ? <p className="sub2">{here.dogName} is in the salon now. You can remove this client once that visit is finished.</p>
              : <button className="link-btn" style={{ alignSelf: "flex-start" }} onClick={removeClient}>Remove this client</button>}
          </section>

          <section className="stack">
            <div className="row row--between wrap" style={{ gap: 8 }}>
              <h2 className="h6">Dogs</h2>
              <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setDogEdit("new")}>+ Add dog</button>
            </div>
            {!data!.dogs.length && <p className="sub2">No dogs on this record yet.</p>}
            {data!.dogs.map((d) => (
              <div key={d.id} className="rec-dog">
                <img src={dogPhoto(d)} alt="" />
                <div className="rec-dog__main">
                  <b>{d.name}</b>
                  <small>{d.breed} · {sizeLabel(salon, d.size)}{d.weightKg ? ` · ${d.weightKg}kg` : ""}</small>
                  {!!d.temperament.length && <span className="row wrap" style={{ gap: 4 }}>{d.temperament.map((t) => <span key={t} className="dw-tag dw-tag--mini dw-tag--pale">{temperamentTags.find((o) => o.id === t)?.label ?? t}</span>)}</span>}
                  {d.coatNotes && <small>Coat: {d.coatNotes}</small>}
                  {(d.vaccinationNotes || d.vetNotes) && <small>Health: {[d.vaccinationNotes, d.vetNotes].filter(Boolean).join(" · ")}</small>}
                  <small>{d.socialPhotoConsent ? "OK to post photos on Facebook" : "No photos on Facebook"}</small>
                </div>
                <div className="rec-dog__actions">
                  <button className="dw-btn dw-btn--sm" onClick={() => setBooking(d.id)}>Book</button>
                  <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setDogEdit(d)}>Edit</button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {c && (
        <section className="stack-sm">
          <h2 className="h6">Coming up</h2>
          {!upcoming.length && <p className="sub2">Nothing booked.</p>}
          {upcoming.map((b) => <VisitRow key={b.id} b={b} />)}
          <h2 className="h6" style={{ marginTop: 16 }}>History</h2>
          {!history.length && <p className="sub2">No visits yet.</p>}
          {history.map((b) => <VisitRow key={b.id} b={b} />)}
        </section>
      )}

      {editing && c && <ClientModal client={c} onClose={() => setEditing(false)} onDone={() => { setEditing(false); toast("Saved"); reload(); }} />}
      {dogEdit && c && <DogModal clientId={c.id} dog={dogEdit === "new" ? undefined : dogEdit} onRemove={removeDog} onClose={() => setDogEdit(null)} onDone={() => { setDogEdit(null); toast("Saved"); reload(); }} />}
      {booking && c && groomers.data && (
        <NewBookingModal clientId={c.id} dogId={booking} groomers={groomers.data.groomers} onClose={() => setBooking(null)} onDone={(r) => { setBooking(null); toast(`${r.dogName} booked for ${formatDate(r.date)} at ${formatTime(r.startMin)}`); reload(); }} />
      )}
    </AdminLayout>
  );
}

function VisitRow({ b }: { b: any }) {
  const { salon } = useSession();
  const live = b.status !== "cancelled" && b.status !== "no_show";
  return (
    <div className={`dw-booking${live ? "" : " dw-booking--cancelled"}`}>
      <span className="dw-booking__time">{formatTime(b.startMin)}</span>
      <span className="dw-booking__main">
        {formatDate(b.date, true)} · {b.dogName}
        <small>{groomLabel(salon, b)} with {b.groomerName} · {formatMoney(b.payment?.finalTotal ?? b.price.total)}</small>
        {(payLine(b) || b.note) && <span className="pay-line">{[payLine(b), b.note && `Note: ${b.note}`].filter(Boolean).join(" · ")}</span>}
      </span>
      <span className={`dw-booking__status dw-tag ${b.status === "booked" ? "dw-tag--outline" : !live ? "" : "dw-tag--accent"}`}>{statusLabels[b.status as keyof typeof statusLabels].short}</span>
    </div>
  );
}

function ClientModal({ client, onClose, onDone }: { client?: Client; onClose: () => void; onDone: (c: Client) => void }) {
  const [f, setF] = useState({ firstName: client?.firstName ?? "", lastName: client?.lastName ?? "", mobile: client ? formatPhone(client.mobile) : "", email: client?.email ?? "", notes: client?.notes ?? "" });
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    try {
      const r = client ? await patch<any>(`/admin/clients/${client.id}`, f) : await post<any>("/admin/clients", f);
      onDone(r.client);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal title={client ? "Edit client" : "Add client"} onClose={onClose}>
      <div className="grid-2">
        <label className="dw-field">First name<input className="dw-input" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></label>
        <label className="dw-field">Surname<input className="dw-input" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></label>
      </div>
      <label className="dw-field">Mobile<input className="dw-input" type="tel" inputMode="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></label>
      <label className="dw-field">Email (optional)<input className="dw-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label className="dw-field">Salon notes (only staff see these)<textarea className="dw-input dw-textarea" rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" onClick={save}>{client ? "Save" : "Add client"}</button>
    </Modal>
  );
}

function DogModal({ clientId, dog, onClose, onDone, onRemove }: { clientId: string; dog?: Dog; onClose: () => void; onDone: () => void; onRemove: (d: Dog) => void }) {
  const { salon } = useSession();
  const [f, setF] = useState({
    name: dog?.name ?? "",
    breed: dog?.breed ?? "",
    size: (dog?.size ?? offered(salon.sizes)[0]?.id ?? "") as SizeTier,
    weightKg: dog?.weightKg ? String(dog.weightKg) : "",
    sex: dog?.sex ?? "",
    birthDate: dog?.birthDate ?? "",
    temperament: (dog?.temperament ?? []) as Temperament[],
    coatNotes: dog?.coatNotes ?? "",
    vaccinationNotes: dog?.vaccinationNotes ?? "",
    vetNotes: dog?.vetNotes ?? "",
    socialPhotoConsent: dog?.socialPhotoConsent ?? false,
  });
  const [error, setError] = useState<string | null>(null);
  const toggle = (t: Temperament) => setF({ ...f, temperament: f.temperament.includes(t) ? f.temperament.filter((x) => x !== t) : [...f.temperament, t] });
  const save = async () => {
    try {
      const body = { ...f, weightKg: f.weightKg ? Number(f.weightKg) : undefined, sex: f.sex || undefined, birthDate: f.birthDate || undefined };
      if (dog) await patch(`/admin/dogs/${dog.id}`, body);
      else await post(`/admin/clients/${clientId}/dogs`, body);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal title={dog ? `Edit ${dog.name}` : "Add dog"} onClose={onClose}>
      <div className="grid-2">
        <label className="dw-field">Name<input className="dw-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="dw-field">Breed<input className="dw-input" value={f.breed} onChange={(e) => setF({ ...f, breed: e.target.value })} /></label>
        <label className="dw-field">Weight (kg)<input className="dw-input" inputMode="decimal" value={f.weightKg} onChange={(e) => setF({ ...f, weightKg: e.target.value.replace(/[^0-9.]/g, "") })} /></label>
        <label className="dw-field">Sex
          <select className="dw-input select" value={f.sex} onChange={(e) => setF({ ...f, sex: e.target.value })}>
            <option value="">Not set</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </label>
        <label className="dw-field">Birthday<input className="dw-input" type="date" value={f.birthDate} onChange={(e) => setF({ ...f, birthDate: e.target.value })} /></label>
      </div>
      <div className="stack-sm">
        <span className="field-label">Size</span>
        <div className="choice-row">{choices(salon.sizes, dog?.size).map((s) => <button key={s.id} className="dw-chip" aria-pressed={f.size === s.id} onClick={() => setF({ ...f, size: s.id })}>{s.label}</button>)}</div>
      </div>
      <div className="stack-sm">
        <span className="field-label">Good to know</span>
        <div className="choice-row">{temperamentTags.map((o) => <button key={o.id} className="dw-chip" aria-pressed={f.temperament.includes(o.id)} onClick={() => toggle(o.id)}>{o.label}</button>)}</div>
      </div>
      <label className="dw-field">Coat notes<input className="dw-input" value={f.coatNotes} onChange={(e) => setF({ ...f, coatNotes: e.target.value })} /></label>
      <label className="dw-field">Vaccinations<input className="dw-input" value={f.vaccinationNotes} onChange={(e) => setF({ ...f, vaccinationNotes: e.target.value })} /></label>
      <label className="dw-field">Vet and health notes<input className="dw-input" value={f.vetNotes} onChange={(e) => setF({ ...f, vetNotes: e.target.value })} /></label>
      <label className="check-row"><input type="checkbox" checked={f.socialPhotoConsent} onChange={(e) => setF({ ...f, socialPhotoConsent: e.target.checked })} /> Owner is happy for photos to go on Facebook</label>
      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" onClick={save}>{dog ? "Save" : "Add dog"}</button>
      {dog && (
        <button type="button" className="link-btn" style={{ alignSelf: "center" }} onClick={() => onRemove(dog)}>
          Remove {dog.name} from this record
        </button>
      )}
    </Modal>
  );
}
