import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { addDays, dayOfMonth, dowShort, formatDate, formatDuration, formatMonthYear, formatTime, isWeekend, salonNow, startOfWeek } from "../../../shared/calendar";
import { formatMoney } from "../../../shared/scheduling";
import { dogPhoto } from "../../../shared/breeds";
import { closedDaysText, groomLabel, offered, sizeLabel, weeksText } from "../../../shared/settings";
import type { Dog } from "../../../shared/types";
import { Icon } from "../../components/Icon";
import { BackButton, Notice, useLoad } from "../../components/ui";
import { useSession } from "../../session";

function ageLabel(birth?: string) {
  if (!birth) return null;
  const years = Math.floor((Date.parse(salonNow().date) - Date.parse(birth)) / (365.25 * 86400000));
  return years < 1 ? "Puppy" : `${years} year${years === 1 ? "" : "s"}`;
}

export function Book() {
  const { draft, setDraft, actor, salon } = useSession();
  const packages = offered(salon.packages);
  const addOns = offered(salon.addOns);
  const nav = useNavigate();
  const [params] = useSearchParams();
  const today = salonNow().date;
  const [weekStart, setWeekStart] = useState(() => startOfWeek(params.get("date") ?? draft.date ?? today));
  const myDogs = useLoad<{ dogs: Dog[] }>(actor?.role === "client" ? "/me/dogs" : null, [actor?.userId]);

  // Prefill from a Facebook "slot just opened" link: /book?date=2027-01-11&time=600
  useEffect(() => {
    const d = params.get("date");
    const t = params.get("time");
    if (d) setDraft({ date: d, startMin: t ? Number(t) : undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Drop anything the salon has stopped offering since it was picked.
  useEffect(() => {
    if (!packages.length) return;
    if (!packages.some((p) => p.id === draft.packageId)) setDraft({ packageId: packages[0].id });
    const still = draft.addOnIds.filter((id) => addOns.some((a) => a.id === id));
    if (still.length !== draft.addOnIds.length) setDraft({ addOnIds: still });
    const sizes = offered(salon.sizes);
    if (!draft.dog.id && !sizes.some((z) => z.id === draft.dog.size)) setDraft((d) => ({ ...d, dog: { ...d.dog, size: (sizes[1] ?? sizes[0]).id } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salon]);

  // Signed-in client: default to their first dog.
  useEffect(() => {
    const d = myDogs.data?.dogs[0];
    if (d && !draft.dog.id) setDraft({ dog: { id: d.id, name: d.name, breed: d.breed, size: d.size, weightKg: d.weightKg, photoUrl: d.photoUrl, birthDate: d.birthDate }, temperament: d.temperament, socialPhotoConsent: d.socialPhotoConsent });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myDogs.data]);

  const q = new URLSearchParams({
    packageId: draft.packageId,
    size: draft.dog.size,
    temperament: draft.temperament.join(","),
    coat: draft.coat,
    addOns: draft.addOnIds.join(","),
    from: weekStart,
    days: "7",
    ...(draft.groomerId ? { groomerId: draft.groomerId } : {}),
    ...(draft.date && draft.date >= weekStart && draft.date <= addDays(weekStart, 6) ? { date: draft.date } : {}),
  });
  const { data, loading } = useLoad<any>(`/availability?${q}`);

  // Keep the selected date/time valid as options change.
  useEffect(() => {
    if (!data) return;
    // Nothing left this week (e.g. it's the weekend): jump to the week of the next free slot.
    if (!data.days.some((d: any) => d.available) && data.next?.date && data.next.date > addDays(weekStart, 6) && !params.get("date")) {
      setWeekStart(startOfWeek(data.next.date));
      return;
    }
    if (!draft.date || draft.date !== data.date) {
      const firstOpen = data.days.find((d: any) => d.available);
      if (draft.date && data.days.some((d: any) => d.date === draft.date && d.available)) return;
      if (firstOpen && (!draft.date || draft.date < weekStart || draft.date > addDays(weekStart, 6))) setDraft({ date: firstOpen.date, startMin: undefined });
    }
    if (draft.startMin != null && data.date === draft.date && !data.slots.some((s: any) => s.startMin === draft.startMin && s.available)) setDraft({ startMin: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const pkg = packages.find((p) => p.id === draft.packageId);
  const photo = draft.dog.name ? dogPhoto(draft.dog) ?? "/assets/photos/welcome-cockapoo.jpg" : "/assets/photos/welcome-cockapoo.jpg";
  const closedNotes = useMemo(() => (data?.days ?? []).filter((d: any) => d.closedReason && !d.closedReason.startsWith("Closed ")).map((d: any) => `${dowShort(d.date)} ${dayOfMonth(d.date)} ${d.closedReason.replace(/ \(bank holiday\)/, "")}`), [data]);
  // The last day clients can book. The salon can go further, so it doesn't get one.
  const last: string | null = data?.last ?? null;
  const tooFar = (d: string) => !!last && d > last;
  const ready = draft.date && draft.startMin != null;
  const age = ageLabel(draft.dog.birthDate);

  return (
    <div className="phone">
      <main className="screen screen--sheet">
        <h1 className="sr-only">Book a groom</h1>
        <section className="dog-card" aria-label="Your dog">
          <img src={photo} alt={draft.dog.name ? `${draft.dog.name}` : "Your dog"} />
          <span className="dog-card__back">
            <BackButton to="/home" />
          </span>
          {age && <span className="dog-card__tab">{age}</span>}
          <div className="dog-card__strip">
            <span>
              <b>{draft.dog.name || "Your dog"}</b>
              <small>{draft.dog.breed ? `${draft.dog.breed} · ${sizeLabel(salon, draft.dog.size)}` : "Tell us about them next"}</small>
            </span>
            {(myDogs.data?.dogs.length ?? 0) > 1 ? (
              <select
                className="dw-btn dw-btn--light dw-btn--sm select"
                aria-label="Change dog"
                value={draft.dog.id}
                onChange={(e) => {
                  const d = myDogs.data!.dogs.find((x) => x.id === e.target.value)!;
                  setDraft({ dog: { id: d.id, name: d.name, breed: d.breed, size: d.size, weightKg: d.weightKg, photoUrl: d.photoUrl, birthDate: d.birthDate }, temperament: d.temperament });
                }}
              >
                {myDogs.data!.dogs.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            ) : (
              (myDogs.data?.dogs.length ?? 0) === 1 ? (
                <button type="button" className="dw-btn dw-btn--light dw-btn--sm" onClick={() => nav("/dogs/new")}>
                  Add another dog
                </button>
              ) : (
                <button type="button" className="dw-btn dw-btn--light dw-btn--sm" onClick={() => nav("/book/dog")}>
                  {draft.dog.name ? "Edit dog details" : "Add dog"}
                </button>
              )
            )}
          </div>
        </section>

        <section className="section">
          <div className="section__head">
            <h2 className="h6">Select grooming package</h2>
          </div>
          <div className="grid-3">
            {packages.map((p) => (
              <button key={p.id} type="button" className="dw-tile" aria-pressed={draft.packageId === p.id} onClick={() => setDraft({ packageId: p.id })}>
                <img src={p.photo} alt="" />
                <span className="dw-tile__label">
                  {p.name}
                  <span>{formatDuration(p.durationMin)}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="sub2">{pkg?.description}</p>
        </section>

        {addOns.length > 0 && (
          <section className="section">
            <h2 className="h6">Add an extra</h2>
            <div className="row wrap" style={{ gap: 8 }} role="group" aria-label="Extras">
              {addOns.map((a) => {
                const on = draft.addOnIds.includes(a.id);
                return (
                  <button key={a.id} type="button" className="dw-chip" aria-pressed={on} onClick={() => setDraft({ addOnIds: on ? draft.addOnIds.filter((x) => x !== a.id) : [...draft.addOnIds, a.id] })}>
                    {a.name}{a.price > 0 && ` · ${formatMoney(a.price)}`}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section className="section">
          <div className="section__head">
            <h2 className="h6">Select date &amp; time</h2>
            <span className="row" style={{ gap: 6 }}>
              <button type="button" className="dw-round dw-round--outline" aria-label="Previous week" disabled={weekStart <= startOfWeek(today)} onClick={() => setWeekStart(addDays(weekStart, -7))}>
                <Icon name="arrow-back" />
              </button>
              <button type="button" className="dw-round dw-round--outline" aria-label="Next week" disabled={!!last && addDays(weekStart, 7) > last} onClick={() => setWeekStart(addDays(weekStart, 7))}>
                <Icon name="arrow-forward" />
              </button>
            </span>
          </div>
          <div className="dw-days">
            {(data?.days ?? Array.from({ length: 7 }, (_, i) => ({ date: addDays(weekStart, i), closedReason: null, available: false }))).map((d: any) => (
              <button
                key={d.date}
                type="button"
                className="dw-day"
                aria-pressed={draft.date === d.date}
                disabled={!!d.closedReason || isWeekend(d.date) || d.date < today || tooFar(d.date)}
                aria-label={`${formatDate(d.date)}${d.closedReason ? `: ${d.closedReason}` : isWeekend(d.date) ? ": closed weekends" : tooFar(d.date) ? ": too far ahead to book online" : !d.available ? ": fully booked" : ""}`}
                onClick={() => setDraft({ date: d.date, startMin: undefined })}
              >
                <span>{dowShort(d.date)}</span>
                <b>{dayOfMonth(d.date)}</b>
              </button>
            ))}
          </div>
          <span className="sub2">
            {formatMonthYear(weekStart)} · {closedNotes.length ? `${closedNotes.join(", ")} · ` : ""}closed {closedDaysText(salon.hours)}
          </span>
          {tooFar(addDays(weekStart, 4)) && <Notice muted>You can book up to {weeksText(salon.rules)} ahead online. Call us for later dates.</Notice>}
          {data?.closedMessage && <Notice>{data.closedMessage}</Notice>}
          <div className="dw-slots" aria-busy={loading}>
            {data && data.date === draft.date &&
              data.slots.map((s: any) => (
                <button key={s.startMin} type="button" className="dw-slot" aria-pressed={draft.startMin === s.startMin} disabled={!s.available} onClick={() => setDraft({ startMin: s.startMin })}>
                  {s.label}
                </button>
              ))}
          </div>
          {data && data.date === draft.date && !tooFar(data.date) && !data.slots.some((s: any) => s.available) && <Notice muted>No free times this day. {data.next ? `Next free: ${data.next.label}.` : ""}</Notice>}
        </section>

        <section className="section">
          <h2 className="h6">Choose groomer</h2>
          <div className="dw-groomers" role="group" aria-label="Groomer">
            <button type="button" className="dw-groomer" aria-pressed={!draft.groomerId} onClick={() => setDraft({ groomerId: null })}>
              <span className="dw-avatar" aria-hidden="true">★</span>
              Any
            </button>
            {data?.groomers.map((g: any) => (
              <button key={g.id} type="button" className="dw-groomer" aria-pressed={draft.groomerId === g.id} onClick={() => setDraft({ groomerId: g.id })}>
                <span className="dw-avatar" aria-hidden="true">{g.avatarUrl ? <img src={g.avatarUrl} alt="" /> : g.initials}</span>
                {g.name}
              </button>
            ))}
          </div>
          {!draft.groomerId && <p className="sub2">"Any" books the first free groomer with the right skills for your dog.</p>}
        </section>

        <label className="dw-field">
          Note
          <input className="dw-input" placeholder="Anything we should know before the groom?" value={draft.note} onChange={(e) => setDraft({ note: e.target.value })} />
        </label>
      </main>

      <div className="fixed-bottom">
        <div className="dw-sheet">
          <span className="dw-sheet__total">
            <small>
              {pkg ? groomLabel(salon, draft) : "…"}
              {ready ? ` · ${formatDate(draft.date!)}, ${formatTime(draft.startMin!)}` : " · pick a time"}
            </small>
            <strong>
              Total: {data ? formatMoney(data.price.total) : "…"}
              {!salon.pricesConfirmed && <span className="sub3" style={{ marginLeft: 6 }}>(estimate)</span>}
            </strong>
          </span>
          <button type="button" className="dw-btn dw-btn--accent" disabled={!ready || !pkg} onClick={() => nav("/book/dog")}>
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
