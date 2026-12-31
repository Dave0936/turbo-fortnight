// Owner adds a booking for a phone call or walk-in: pick or add the client
// and dog, then the groom, groomer, day and a free time. The server applies
// the same slot rules as online booking (hours, leave, skills, no clashes).
import { useEffect, useMemo, useState } from "react";
import { closedLine, formatDate, formatTime, isWeekend, salonNow } from "../../../shared/calendar";
import { formatPhone } from "../../../shared/format";
import { formatMoney } from "../../../shared/scheduling";
import { offered } from "../../../shared/settings";
import type { CoatCondition, Groomer, SizeTier } from "../../../shared/types";
import { api, post } from "../../api";
import { ErrorText, Modal, useLoad } from "../../components/ui";
import { useSession } from "../../session";

interface ClientRow {
  id: string;
  firstName: string;
  lastName: string;
  mobile: string;
  dogs: { id: string; name: string; breed: string; size: SizeTier }[];
}

export function NewBookingModal({ date, groomers, clientId, dogId, onClose, onDone }: {
  date?: string;
  groomers: Groomer[];
  clientId?: string;
  dogId?: string;
  onClose: () => void;
  onDone: (b: { dogName: string; date: string; startMin: number }) => void;
}) {
  const { salon } = useSession();
  const packages = offered(salon.packages);
  const sizes = offered(salon.sizes);
  const addOns = offered(salon.addOns);
  const clients = useLoad<{ clients: ClientRow[] }>("/admin/clients");
  const [q, setQ] = useState("");
  const [client, setClient] = useState<ClientRow | "new" | null>(null);
  const [newClient, setNewClient] = useState({ firstName: "", lastName: "", mobile: "" });
  const [dog, setDog] = useState<ClientRow["dogs"][number] | "new" | null>(null);
  const [newDog, setNewDog] = useState<{ name: string; breed: string; size: SizeTier }>({ name: "", breed: "", size: sizes[0]?.id ?? "" });
  const [packageId, setPackageId] = useState(packages[0]?.id ?? "");
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [coat, setCoat] = useState<CoatCondition>("good");
  const [groomerId, setGroomerId] = useState("");
  const today = salonNow().date;
  const [day, setDay] = useState(date && date >= today ? date : today);
  const [startMin, setStartMin] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [sendText, setSendText] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Coming from a client's record: start with them (and their dog) chosen.
  useEffect(() => {
    if (!clients.data || client) return;
    const c = clients.data.clients.find((x) => x.id === clientId);
    if (c) {
      setClient(c);
      const d = c.dogs.find((x) => x.id === dogId) ?? (c.dogs.length === 1 ? c.dogs[0] : null);
      if (d) setDog(d);
    }
  }, [clients.data, clientId, dogId, client]);

  const matches = useMemo(() => {
    const term = q.trim().toLowerCase().replace(/\s+/g, "");
    if (!term || !clients.data) return [];
    return clients.data.clients
      .filter((c) => `${c.firstName}${c.lastName}${c.mobile}${formatPhone(c.mobile)}${c.dogs.map((d) => d.name).join("")}`.toLowerCase().replace(/\s+/g, "").includes(term))
      .slice(0, 6);
  }, [q, clients.data]);

  const size: SizeTier = dog && dog !== "new" ? dog.size : newDog.size;
  const dogReady = dog === "new" ? !!(newDog.name.trim() && newDog.breed.trim()) : !!dog;
  const avail = useLoad<any>(
    dogReady && !isWeekend(day) ? `/availability?packageId=${packageId}&size=${size}&coat=${coat}&addOns=${addOnIds.join(",")}&date=${day}&from=${day}&days=1${groomerId ? `&groomerId=${groomerId}` : ""}` : null,
    [packageId, addOnIds, size, coat, day, groomerId, dogReady],
  );
  useEffect(() => setStartMin(null), [packageId, addOnIds, size, coat, day, groomerId]);

  const save = async () => {
    setError(null);
    if (!client) return setError("Choose the client, or add a new one");
    if (!dogReady) return setError("Choose the dog, or add a new one");
    if (startMin === null) return setError("Pick a time");
    setBusy(true);
    try {
      let clientIdToUse = client !== "new" ? client.id : undefined;
      if (client === "new") {
        if (!newClient.firstName.trim() || !newClient.mobile.trim()) throw new Error("Add the client's first name and mobile");
        clientIdToUse = (await post<any>("/admin/clients", newClient)).client.id;
      }
      let d = dog !== "new" ? dog! : null;
      if (dog === "new") d = (await post<any>(`/admin/clients/${clientIdToUse}/dogs`, newDog)).dog;
      // Temperament and consent come from the dog's record on the server side.
      const full = d && "temperament" in d ? (d as any) : await api<any>(`/dogs/${d!.id}`).then((r) => r.dog).catch(() => null);
      await post("/admin/bookings", {
        packageId,
        addOnIds,
        date: day,
        startMin,
        groomerId: groomerId || null,
        note: note.trim() || undefined,
        clientId: clientIdToUse,
        silent: !sendText,
        owner: { firstName: "", lastName: "", mobile: "" },
        dog: { id: d!.id, name: d!.name, breed: d!.breed, size: d!.size },
        intake: { coat, temperament: full?.temperament ?? [], vaccinationNotes: full?.vaccinationNotes, vetNotes: full?.vetNotes, socialPhotoConsent: !!full?.socialPhotoConsent, policyAccepted: true },
      });
      onDone({ dogName: d!.name, date: day, startMin });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const slots: { startMin: number; available: boolean }[] = avail.data?.slots ?? [];
  const price = avail.data?.price?.total;

  return (
    <Modal title="New booking" onClose={onClose}>
      <section className="stack-sm">
        <h3 className="h7">Client</h3>
        {client && client !== "new" ? (
          <div className="pick-row">
            <span><b>{client.firstName} {client.lastName}</b><small>{formatPhone(client.mobile)}</small></span>
            <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => { setClient(null); setDog(null); }}>Change</button>
          </div>
        ) : client === "new" ? (
          <div className="stack-sm">
            <div className="grid-2">
              <label className="dw-field">First name<input className="dw-input" value={newClient.firstName} onChange={(e) => setNewClient({ ...newClient, firstName: e.target.value })} /></label>
              <label className="dw-field">Surname<input className="dw-input" value={newClient.lastName} onChange={(e) => setNewClient({ ...newClient, lastName: e.target.value })} /></label>
            </div>
            <label className="dw-field">Mobile<input className="dw-input" type="tel" inputMode="tel" value={newClient.mobile} onChange={(e) => setNewClient({ ...newClient, mobile: e.target.value })} placeholder="07700 900123" /></label>
            <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setClient(null)}>Search existing clients instead</button>
          </div>
        ) : (
          <div className="stack-sm">
            <label className="dw-field">Find by name, mobile or dog<input className="dw-input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Sarah, 07700, Biscuit" /></label>
            {matches.map((c) => (
              <button key={c.id} className="pick-row pick-row--btn" onClick={() => { setClient(c); setDog(c.dogs.length === 1 ? c.dogs[0] : null); }}>
                <span><b>{c.firstName} {c.lastName}</b><small>{formatPhone(c.mobile)}{c.dogs.length ? ` · ${c.dogs.map((d) => d.name).join(", ")}` : ""}</small></span>
              </button>
            ))}
            {q.trim() && clients.data && !matches.length && <p className="sub2">No client matches “{q.trim()}”.</p>}
            <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => { setClient("new"); setDog("new"); }}>+ New client</button>
          </div>
        )}
      </section>

      {client && (
        <section className="stack-sm">
          <h3 className="h7">Dog</h3>
          {client !== "new" && (
            <div className="row wrap" style={{ gap: 8 }}>
              {client.dogs.map((d) => <button key={d.id} className="dw-chip" aria-pressed={dog !== "new" && dog?.id === d.id} onClick={() => setDog(d)}>{d.name} · {d.breed}</button>)}
              <button className="dw-chip" aria-pressed={dog === "new"} onClick={() => setDog("new")}>+ New dog</button>
            </div>
          )}
          {dog === "new" && (
            <div className="stack-sm">
              <div className="grid-2">
                <label className="dw-field">Dog's name<input className="dw-input" value={newDog.name} onChange={(e) => setNewDog({ ...newDog, name: e.target.value })} /></label>
                <label className="dw-field">Breed<input className="dw-input" value={newDog.breed} onChange={(e) => setNewDog({ ...newDog, breed: e.target.value })} /></label>
              </div>
              <div className="row wrap" style={{ gap: 8 }} role="group" aria-label="Size">
                {sizes.map((s) => <button key={s.id} className="dw-chip" aria-pressed={newDog.size === s.id} onClick={() => setNewDog({ ...newDog, size: s.id })}>{s.label}</button>)}
              </div>
            </div>
          )}
        </section>
      )}

      {client && dogReady && (
        <section className="stack-sm">
          <h3 className="h7">Groom</h3>
          <div className="grid-2">
            <label className="dw-field">Package
              <select className="dw-input select" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
                {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="dw-field">Coat today
              <select className="dw-input select" value={coat} onChange={(e) => setCoat(e.target.value as CoatCondition)}>
                <option value="good">Good</option>
                <option value="tangles">Some tangles</option>
                <option value="matted">Matted</option>
              </select>
            </label>
            <label className="dw-field">Groomer
              <select className="dw-input select" value={groomerId} onChange={(e) => setGroomerId(e.target.value)}>
                <option value="">Any free groomer</option>
                {groomers.filter((g) => g.active).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
            <label className="dw-field">Day<input className="dw-input" type="date" min={today} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} /></label>
          </div>
          {addOns.length > 0 && (
            <div className="row wrap" style={{ gap: 8 }} role="group" aria-label="Extras">
              {addOns.map((a) => <button key={a.id} className="dw-chip" aria-pressed={addOnIds.includes(a.id)} onClick={() => setAddOnIds(addOnIds.includes(a.id) ? addOnIds.filter((x) => x !== a.id) : [...addOnIds, a.id])}>{a.name}{a.price > 0 && ` · ${formatMoney(a.price)}`}</button>)}
            </div>
          )}
          <span className="sub2">{formatDate(day, true)}{price !== undefined ? ` · ${formatMoney(price)}${salon.pricesConfirmed ? "" : " estimate"}` : ""}</span>
          {isWeekend(day) ? (
            <p className="sub2">The salon is closed at weekends.</p>
          ) : avail.data?.days?.[0]?.closedReason ? (
            <p className="sub2">{closedLine(avail.data.days[0].closedReason)}</p>
          ) : (
            <div className="slot-grid" role="group" aria-label="Time">
              {slots.map((s) => (
                <button key={s.startMin} className="dw-chip" disabled={!s.available} aria-pressed={startMin === s.startMin} onClick={() => setStartMin(s.startMin)}>{formatTime(s.startMin)}</button>
              ))}
              {avail.data && !slots.some((s) => s.available) && <p className="sub2">No free times that day{groomerId ? " for this groomer" : ""}.</p>}
            </div>
          )}
          <label className="dw-field">Note for the groomer (optional)<input className="dw-input" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <label className="check-row"><input type="checkbox" checked={sendText} onChange={(e) => setSendText(e.target.checked)} /> Text the owner a confirmation</label>
        </section>
      )}

      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" disabled={busy || startMin === null} onClick={save}>
        {startMin === null ? "Pick a time" : `Book ${formatDate(day)} at ${formatTime(startMin)}`}
      </button>
    </Modal>
  );
}
