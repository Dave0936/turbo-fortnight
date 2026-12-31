import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { dogPhoto } from "../../../shared/breeds";
import { formatDate, formatTime } from "../../../shared/calendar";
import { extraTimeText, offered, sizeFromWeight, sizeRange, termsNow } from "../../../shared/settings";
import { temperamentTags } from "../../../shared/tenant";
import { formatMoney } from "../../../shared/scheduling";
import type { CoatCondition } from "../../../shared/types";
import { api, post } from "../../api";
import { Icon } from "../../components/Icon";
import { BackButton, ErrorText, Notice } from "../../components/ui";
import { useSession } from "../../session";

export function Intake() {
  const { draft, setDraft, actor, tenant, salon, refreshSalon, resetDraft } = useSession();
  const nav = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [slotCheck, setSlotCheck] = useState<{ ok: boolean; alternatives: { startMin: number; label: string }[]; price?: any; extra?: string; details: string } | null>(null);
  const [recheck, setRecheck] = useState(0);

  useEffect(() => {
    if (!draft.date || draft.startMin == null) nav("/book", { replace: true });
    // Prefill the owner from the signed-in client profile.
    if (actor?.clientId && !draft.owner.mobile)
      api<{ client: any }>("/me").then(({ client }) => client && setDraft({ owner: { firstName: client.firstName, lastName: client.lastName, mobile: client.mobile, email: client.email } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Coat, size and temperament change the slot length: re-check the chosen time.
  const details = String(new URLSearchParams({ packageId: draft.packageId, addOns: draft.addOnIds.join(","), size: draft.dog.size, temperament: draft.temperament.join(","), coat: draft.coat, from: draft.date ?? "", days: "1", date: draft.date ?? "", ...(draft.groomerId ? { groomerId: draft.groomerId } : {}) }));
  useEffect(() => {
    if (!draft.date || draft.startMin == null) return;
    const t = setTimeout(() => {
      api<any>(`/availability?${details}`).then((a) => {
        const ok = a.slots.some((s: any) => s.startMin === draft.startMin && s.available);
        const alternatives = a.slots.filter((s: any) => s.available).sort((x: any, y: any) => Math.abs(x.startMin - draft.startMin!) - Math.abs(y.startMin - draft.startMin!)).slice(0, 4);
        setSlotCheck({ ok, alternatives, price: a.price, extra: a.plan.extraTimeReason, details });
      }, () => {});
    }, 250);
    return () => clearTimeout(t);
  }, [draft.date, draft.startMin, details, recheck]);

  const deposit = salon.policy.depositEnabled ? formatMoney(slotCheck?.price?.deposit ?? salon.policy.depositAmount) : null;
  const dogName = draft.dog.name || "your dog";
  const size = salon.sizes.find((z) => z.id === draft.dog.size);
  const set = (k: keyof typeof draft.dog, v: string | number | undefined) => setDraft((d) => ({ ...d, dog: { ...d.dog, [k]: v } }));
  const setOwner = (k: keyof typeof draft.owner, v: string) => setDraft((d) => ({ ...d, owner: { ...d.owner, [k]: v } }));
  const toggleTemp = (t: (typeof temperamentTags)[number]["id"]) =>
    setDraft((d) => ({ ...d, temperament: d.temperament.includes(t) ? d.temperament.filter((x) => x !== t) : [...d.temperament, t] }));

  const onPhoto = (f: File | undefined) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => set("photoUrl", String(r.result));
    r.readAsDataURL(f);
  };

  async function confirm() {
    setError(null);
    if (!draft.dog.name.trim() || !draft.dog.breed.trim()) return setError("Please add your dog's name and breed");
    if (!draft.owner.firstName.trim() || !draft.owner.mobile.trim()) return setError("Please add your name and mobile so we can text you");
    if (!draft.policyAccepted) return setError(`Please agree to the ${deposit ? "deposit and " : ""}cancellation policy`);
    if (slotCheck && !slotCheck.ok) return setError("Your chosen time no longer fits. Pick one of the times above.");
    setBusy(true);
    try {
      const photoUrl = draft.dog.photoUrl?.startsWith("data:") ? undefined : draft.dog.photoUrl; // uploads go via staff for now
      const res = await post<any>("/bookings", {
        packageId: draft.packageId,
        addOnIds: draft.addOnIds,
        // What's on the screen now, so a change of price or policy is never sprung on anyone.
        shown: tenant && slotCheck?.price && slotCheck.details === details ? { total: slotCheck.price.total, deposit: slotCheck.price.deposit, terms: termsNow(salon) } : undefined,
        date: draft.date,
        startMin: draft.startMin,
        groomerId: draft.groomerId,
        note: draft.note,
        owner: draft.owner,
        dog: { ...draft.dog, photoUrl },
        intake: { coat: draft.coat, temperament: draft.temperament, vaccinationNotes: draft.vaccinationNotes, vetNotes: draft.vetNotes, groomerNotes: draft.groomerNotes, socialPhotoConsent: draft.socialPhotoConsent, policyAccepted: draft.policyAccepted },
      });
      sessionStorage.setItem(`dw_photo_${res.booking.id}`, draft.dog.photoUrl ?? "");
      resetDraft();
      nav(`/confirmed/${res.booking.id}?t=${res.booking.accessToken}`);
    } catch (e) {
      setError((e as Error).message);
      refreshSalon().catch(() => {});
      setRecheck((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="phone">
      <main className="screen" style={{ paddingBottom: 120 }}>
        <header className="screen-title">
          <BackButton to="/book" />
          <h1 className="h5">About your dog</h1>
        </header>

        <div className="row">
          <label className="photo-circle" style={{ cursor: "pointer" }}>
            {dogPhoto(draft.dog) ? <img src={dogPhoto(draft.dog)} alt="" style={draft.dog.photoUrl ? undefined : { opacity: 0.85 }} /> : null}
            <span className="photo-circle__badge" aria-hidden="true">
              <Icon name="plus" />
            </span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} aria-label="Add a photo of your dog" />
          </label>
          <div className="stack-sm" style={{ gap: 4 }}>
            <span className="sub1">Owner: {[draft.owner.firstName, draft.owner.lastName].filter(Boolean).join(" ") || "you"}</span>
            <span className="sub2">A few details so your groomer is ready for {dogName}.</span>
          </div>
        </div>

        <div className="grid-2">
          <label className="dw-field">
            Your first name
            <input className="dw-input" value={draft.owner.firstName} onChange={(e) => setOwner("firstName", e.target.value)} autoComplete="given-name" />
          </label>
          <label className="dw-field">
            Surname
            <input className="dw-input" value={draft.owner.lastName} onChange={(e) => setOwner("lastName", e.target.value)} autoComplete="family-name" />
          </label>
          <label className="dw-field">
            Dog's name
            <input className="dw-input" value={draft.dog.name} onChange={(e) => set("name", e.target.value)} />
          </label>
          <label className="dw-field">
            Breed
            <input className="dw-input" value={draft.dog.breed} onChange={(e) => set("breed", e.target.value)} placeholder="e.g. Cockapoo" />
          </label>
        </div>
        <label className="dw-field">
          Mobile for "ready to collect" texts
          <span className="dw-input-group">
            <span className="dw-prefix">+44</span>
            <input className="dw-input" inputMode="tel" autoComplete="tel" value={draft.owner.mobile.replace(/^\+44/, "")} onChange={(e) => setOwner("mobile", e.target.value)} placeholder="7700 900123" />
          </span>
        </label>
        <label className="dw-field">
          Email (optional, for your confirmation)
          <input className="dw-input" type="email" autoComplete="email" value={draft.owner.email ?? ""} onChange={(e) => setOwner("email", e.target.value)} />
        </label>

        <section className="section">
          <label className="dw-field">
            Weight, if you know it (we'll pick the size)
            <span className="input-suffix" style={{ maxWidth: 180 }}>
              <input className="dw-input" inputMode="decimal" value={draft.dog.weightKg ?? ""} onChange={(e) => {
                const kg = Number(e.target.value);
                setDraft((d) => ({ ...d, dog: { ...d.dog, weightKg: kg || undefined, size: kg ? sizeFromWeight(salon, kg) : d.dog.size } }));
              }} />
              <span aria-hidden="true">kg</span>
            </span>
          </label>
          <h2 className="label">Size</h2>
          <div className="chips-eq" role="group" aria-label="Size">
            {offered(salon.sizes).map((s) => (
              <button key={s.id} type="button" className="dw-chip" aria-pressed={draft.dog.size === s.id} onClick={() => set("size", s.id)} title={sizeRange(salon, s)}>
                {s.label}
              </button>
            ))}
          </div>
          <span className="sub2">{size && sizeRange(salon, size)}</span>
        </section>

        <section className="section">
          <h2 className="label">Coat today</h2>
          <div className="chips-eq" role="group" aria-label="Coat today">
            {([["good", "Good"], ["tangles", "Some tangles"], ["matted", "Matted"]] as [CoatCondition, string][]).map(([id, label]) => (
              <button key={id} type="button" className="dw-chip" aria-pressed={draft.coat === id} onClick={() => setDraft({ coat: id })}>
                {label}
              </button>
            ))}
          </div>
          {draft.coat === "matted" && (
            <Notice>
              Matting may need a quick consultation and a de-matting surcharge{tenant && salon.matting.price > 0 ? ` (from ${formatMoney(salon.matting.price)})` : ""}, confirmed at drop-off before we start.
            </Notice>
          )}
        </section>

        <section className="section">
          <h2 className="label">Good to know</h2>
          <div className="row wrap" style={{ gap: 8 }} role="group" aria-label="Temperament">
            {temperamentTags.map((t) => (
              <button key={t.id} type="button" className="dw-chip" aria-pressed={draft.temperament.includes(t.id)} onClick={() => toggleTemp(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          {extraTimeText(salon.rules) && <span className="sub2">We allow {salon.rules.extraMin} minutes more for dogs ticked as {extraTimeText(salon.rules)}, so nobody's rushed.</span>}
        </section>

        {slotCheck && !slotCheck.ok && (
          <div className="stack-sm">
            <Notice>
              With these details {dogName}'s groom takes a little longer, so {formatTime(draft.startMin!)} on {formatDate(draft.date!)} no longer fits. {slotCheck.alternatives.length ? "Pick a nearby time:" : "Please go back and choose another day."}
            </Notice>
            <div className="dw-slots">
              {slotCheck.alternatives.map((s) => (
                <button key={s.startMin} type="button" className="dw-slot" onClick={() => setDraft({ startMin: s.startMin })}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="dw-field">
          Vaccinations &amp; vet notes
          <textarea className="dw-input dw-textarea textarea" value={draft.vaccinationNotes} onChange={(e) => setDraft({ vaccinationNotes: e.target.value })} placeholder="Booster date, kennel cough, allergies, skin conditions, medication…" />
        </label>
        <label className="dw-field">
          Notes for your groomer
          <input className="dw-input" value={draft.groomerNotes} onChange={(e) => setDraft({ groomerNotes: e.target.value })} placeholder="Length, style, anything they love or hate" />
        </label>

        <div className="check-list">
          <label className="dw-check">
            <input type="checkbox" checked={draft.socialPhotoConsent} onChange={(e) => setDraft({ socialPhotoConsent: e.target.checked })} />
            Share {draft.dog.name || "my dog"}'s makeover photos on the Doggywood Facebook page
          </label>
          <label className="dw-check">
            <input type="checkbox" checked={draft.policyAccepted} onChange={(e) => setDraft({ policyAccepted: e.target.checked })} />
            <span>
              I agree to the {deposit ? `${deposit} deposit and ` : ""}
              {salon.policy.cancellationHours}-hour cancellation policy
            </span>
          </label>
          {tenant && <p className="sub2">{salon.policy.wording}</p>}
        </div>
        {slotCheck?.price && (
          <p className="sub1">
            Estimated total {formatMoney(slotCheck.price.total)}
            {slotCheck.price.matting ? ` incl. ${formatMoney(slotCheck.price.matting)} de-matting` : ""}. {tenant?.dropOff.smallPrint}
          </p>
        )}
        <ErrorText error={error} />
      </main>
      <div className="fixed-bottom" style={{ padding: "16px 20px 22px", background: "var(--ground)", display: "flex", gap: 12 }}>
        <button type="button" className="dw-btn dw-btn--lg" style={{ flex: 1 }} disabled={busy} onClick={confirm}>
          {busy ? "Booking…" : "Confirm booking"}
        </button>
      </div>
    </div>
  );
}
