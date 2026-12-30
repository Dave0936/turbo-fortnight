"use client";

import { startTransition, useActionState, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { book, findTimes, holdTime, startPayment, type BookingState } from "@/app/book/actions";
import { CardField, cardsOnline, type CardHandle } from "@/components/booking/CardField";
import { Cancellation, PatchTestWindow, PhoneLink } from "@/components/Facts";
import { Title } from "@/components/Lines";
import { PRICE_TERMS, priceLabel, tierNames, type Service } from "@/content/services";
import { hospitality, hours, phone } from "@/content/site";
import { messages, stepOf, type Field, type FieldErrors, type PatchPath } from "@/lib/booking-request";
import { partOfDay, readTestOption, testInstant, type TestOption, type Times } from "@/lib/booking-times";
import { clock, longDay, monthOf, salonDay, salonInstant, shortDay, weekday } from "@/lib/clock";
import { freeUntil } from "@/lib/salon/cancellation";
import type { Hold, Intent, StylistDto, StylistTier } from "@/lib/salon/contract";
import { coverage } from "@/lib/salon/patch-test";

export type FlowProps = {
  live: boolean;
  services: (Pick<Service, "id" | "name" | "note" | "priceFrom" | "requiresPatchTest" | "tiers"> & { group: string })[];
  stylists: StylistDto[];
  initial: string;
  /** Opens on the patch-test step with "just the test" chosen. */
  testOnly: boolean;
  times: Times;
  tests: TestOption[];
  policyVersion: number;
  policyFrom: string;
  picture: ReactNode;
  policy: ReactNode;
};

type Step = 1 | 2 | 3 | 4;
const names: Record<Step, string> = { 1: "Service", 2: "Patch test", 3: "Day & time", 4: "Your details" };
const drinks = ["Coffee", "Tea", "A glass of something", "Nothing, thanks"];

const Problem = ({ field, errors }: { field: Field; errors: FieldErrors }) =>
  errors[field] ? <p className="pb" id={`${field}-problem`}>{errors[field]}</p> : null;

const testLabel = (option: TestOption) =>
  option.startMin === null ? `Walk in ${option.label === "Today" ? "today" : shortDay(option.date)}` : `${shortDay(option.date)}, ${clock(option.startMin)}`;

export function BookingFlow(props: FlowProps) {
  const { live, services, stylists, times: firstTimes, tests } = props;
  const [state, submit, sending] = useActionState<BookingState, FormData>(book, { status: "idle" });

  // The server can answer without scripts, so its reply is read here as well as in the effect below.
  const [step, setStep] = useState<Step>(props.testOnly ? 2 : 1);
  const [reached, setReached] = useState<Step>(step);
  const [serviceId, setServiceId] = useState(props.initial);
  const [tier, setTier] = useState<StylistTier | "">("");
  const [mentor, setMentor] = useState(false);
  const [patch, setPatch] = useState<PatchPath>(props.testOnly ? "only" : "first");
  const [test, setTest] = useState((props.testOnly && tests.find((t) => t.startMin !== null)?.value) || (tests[0]?.value ?? ""));
  const [times, setTimes] = useState<Times | null>(firstTimes);
  const [looking, setLooking] = useState(false);
  const [from, setFrom] = useState<string | null>(null);
  const [date, setDate] = useState(firstTimes.date ?? "");
  const [time, setTime] = useState("");
  const [drink, setDrink] = useState("");
  const [dog, setDog] = useState(false);
  const [who, setWho] = useState({ first: "", last: "", mobile: "", email: "", notes: "" });
  const [pay, setPay] = useState<"card" | "deposit" | "by-phone">(live && cardsOnline ? "card" : "by-phone");
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>(state.status === "invalid" ? state.errors : {});
  const [notice, setNotice] = useState<string | null>(state.status === "refused" ? state.message : null);
  const [hold, setHold] = useState<Hold | null>(null);
  const [intent, setIntent] = useState<Intent | null>(null);
  const [answered, setAnswered] = useState(!["idle", "invalid", "refused"].includes(state.status));

  const form = useRef<HTMLFormElement>(null);
  const card = useRef<CardHandle>(null);
  const reply = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const service = services.find((s) => s.id === serviceId) ?? services[0]!;
  const training = service.tiers.join() === "apprentice";
  const actualTier: StylistTier | "" = training ? "apprentice" : service.tiers.includes(tier as StylistTier) ? tier : "";
  const needsTest = service.requiresPatchTest;
  const only = needsTest && patch === "only";
  const chosenTest = needsTest && patch !== "ask" ? readTestOption(test) : null;
  const slots = tests.filter((t) => t.startMin !== null);
  const walkIns = tests.filter((t) => t.startMin === null);
  const window = useMemo(() => (chosenTest ? coverage({ at: testInstant(chosenTest, hours) }) : null), [test, patch, needsTest]); // eslint-disable-line react-hooks/exhaustive-deps
  const slot = times?.times.find((t) => t.value === time) ?? null;
  const stylist = live && slot ? stylists.find((s) => slot.stylistIds.includes(s.id) && (!actualTier || s.tier === actualTier)) : undefined;

  // Ask the diary again whenever something that changes the answer changes.
  const asked = useRef("");
  useEffect(() => {
    if (step !== 3) return;
    const question = { serviceId, tier: actualTier || null, from, date: date || null, test: patch === "first" && needsTest ? chosenTest : null };
    const key = JSON.stringify(question);
    if (asked.current === key) return;
    asked.current = key;
    setLooking(true);
    findTimes(question).then((found) => {
      if (asked.current !== key) return;
      setTimes(found);
      setLooking(false);
      const day = found?.date ?? "";
      asked.current = JSON.stringify({ ...question, date: day || null });
      setDate(day);
      setTime((now) => (found?.times.some((t) => t.value === now) ? now : ""));
    });
  }, [step, serviceId, actualTier, from, date, patch, test]); // eslint-disable-line react-hooks/exhaustive-deps

  // Take the reader to the top of each new step, and say what it is.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const title = form.current?.querySelector<HTMLElement>(`[data-step="${step}"] h2`);
    globalThis.scrollTo({ top: 0 });
    title?.focus({ preventScroll: true });
  }, [step]);

  const go = (to: Step) => {
    moved.current = true;
    setErrors({});
    setStep(to);
    setReached((was) => (to > was ? to : was));
  };

  /** A problem goes as soon as its field is touched again. */
  const settle = (name: string) => setErrors((was) => (was[name as Field] ? { ...was, [name]: undefined } : was));

  const fail = (found: FieldErrors) => {
    setErrors(found);
    const first = (Object.keys(stepOf) as Field[]).find((f) => found[f]);
    if (!first) return;
    setStep(stepOf[first]);
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus());
  };

  const next = async () => {
    setNotice(null);
    const missing: FieldErrors = {};
    const need = (field: Field, ok: unknown) => { if (!ok) missing[field] = messages[field]; };
    if (step === 1) need("mentor", !(actualTier === "apprentice") || mentor);
    if (step === 2 && patch !== "ask") need("test", only ? slots.some((t) => t.value === test) : chosenTest);
    if (step === 3) { need("date", date); need("time", time); }
    if (Object.keys(missing).length) return fail(missing);
    if (step === 1) return go(needsTest ? 2 : 3);
    if (step === 2) return go(only ? 4 : 3);
    if (live && slot) {
      const kept = await holdTime({ serviceId, stylistId: stylist?.id ?? null, date, startMin: Number(time), replaces: hold?.id ?? null });
      if (kept && "refused" in kept) {
        asked.current = "";
        setNotice(kept.refused);
        setTime("");
        return;
      }
      setHold(kept?.hold ?? null);
      setIntent(null);
    }
    go(4);
  };

  // Stripe's form needs an intent, and each way of paying needs its own.
  useEffect(() => {
    if (step !== 4 || !hold || !cardsOnline || pay === "by-phone") return;
    let gone = false;
    setIntent(null);
    startPayment(hold.id, pay).then((made) => {
      if (gone) return;
      if (made) setIntent(made);
      else {
        setPay("by-phone");
        setNotice("We can’t take cards online just now, so we’ll do it when we ring.");
      }
    });
    return () => { gone = true; };
  }, [step, hold, pay]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const data = new FormData(event.currentTarget);
    const missing: FieldErrors = {};
    if (!who.first.trim()) missing.first = messages.first;
    if (!who.last.trim()) missing.last = messages.last;
    if (who.mobile.replace(/\D/g, "").length < 10) missing.mobile = messages.mobile;
    if (!only && !agreed) missing.terms = messages.terms;
    if (Object.keys(missing).length) return fail(missing);
    if (!only && pay !== "by-phone") {
      const done = await card.current?.confirm();
      if (!done || "problem" in done) return setNotice(done?.problem ?? "The card form hasn’t loaded yet. Give it a moment.");
      data.set("intent", done.intentId);
    }
    startTransition(() => submit(data));
  };

  useEffect(() => {
    if (state.status === "idle") return;
    if (state.status === "invalid") return fail(state.errors);
    if (state.status === "refused") {
      setNotice(state.message);
      if (state.code === "slot-taken" || state.code === "hold-expired") {
        asked.current = "";
        setStep(3);
      } else if (state.code.startsWith("patch-test")) setStep(2);
      return;
    }
    setAnswered(true);
    globalThis.scrollTo({ top: 0 });
    requestAnimationFrame(() => reply.current?.focus({ preventScroll: true }));
  }, [state]);

  const at = (n: Step) => ({ className: "step", "data-step": n, "data-on": step === n && !answered ? "" : undefined });
  const field = (name: Field) => ({ "data-field": name, "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `${name}-problem` : undefined });
  const startsAt = date && /^\d+$/.test(time) ? salonInstant(date, Number(time)) : null;
  const freeBy = startsAt && freeUntil(startsAt);
  const back = (to: Step) => <button type="button" className="ln sm" onClick={() => go(to)}>Back</button>;

  const summary: [string, ReactNode][] = [
    ...(!only ? [["With", stylist ? `${stylist.firstName}, ${tierNames[stylist.tier].name}` : actualTier ? tierNames[actualTier].name : "Whoever’s free"] as [string, ReactNode]] : []),
    ["Patch test", !needsTest ? "Not needed" : patch === "ask" ? "We’ll check" : chosenTest && reached > 1 ? (chosenTest.startMin === null ? `Walk in, ${shortDay(chosenTest.date)}` : `${shortDay(chosenTest.date)}, ${clock(chosenTest.startMin)}`) : "Next step"],
    ...(!only ? [["When", time && date ? `${shortDay(date)}, ${slot?.label ?? time}` : "Not chosen yet"] as [string, ReactNode]] : []),
    ...(!only && reached > 2 && drink ? [["Waiting for you", drink] as [string, ReactNode]] : []),
    ...(!only && dog ? [["Coming too", "Your dog"] as [string, ReactNode]] : []),
  ];

  return (
    <main className="bk">
      <ol className="rail" aria-label="Steps">
        {([1, 2, 3, 4] as Step[]).map((n) => {
          const skipped = (n === 2 && !needsTest) || (n === 3 && only);
          const label = <><span className="no">{n}</span><span>{names[n]}{skipped && <span className="d"><br />Not needed</span>}<span className="m">, step {n} of 4</span></span></>;
          const current = n === step && !answered ? "step" as const : undefined;
          return (
            <li key={n}>
              {n < step && !skipped && !answered
                ? <button type="button" onClick={() => go(n)}>{label}</button>
                : <span aria-current={current}>{label}</span>}
            </li>
          );
        })}
      </ol>

      <div className="bk-f">
        {answered && <Answer state={state} heading={reply} service={service.name} only={only} onChange={() => setAnswered(false)} />}
        <form ref={form} action={submit} onSubmit={send} onChange={(event) => settle((event.target as unknown as HTMLInputElement).name)} noValidate hidden={answered}>
          <noscript><p className="note" style={{ marginBottom: 40 }}>{live ? <>Booking online needs JavaScript. Please ring <PhoneLink />.</> : "All four steps are below. Fill in what applies to you."}</p></noscript>
          <input type="hidden" name="policy" value={props.policyVersion} />
          <input type="hidden" name="hold" value={hold?.id ?? ""} />
          <input type="hidden" name="stylist" value={stylist?.id ?? ""} />
          <div className="sr" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label></div>

          {/* 1. Service */}
          <section {...at(1)}>
            <div className="step-hd">
              <Heading caps="What would" soft="you like done?" first />
              <p className="hu w">Every price is {PRICE_TERMS}.</p>
            </div>
            <fieldset className="gp">
              <legend className="sr">Service</legend>
              <div className="rows">
                {services.map((s) => (
                  <label key={s.id} className="opt">
                    <input type="radio" name="service" value={s.id} checked={s.id === serviceId} onChange={() => setServiceId(s.id)} />
                    <span><span className="t3">{s.name}</span>{s.requiresPatchTest && <><br /><span className="hu">Needs a patch test</span></>}</span>
                    <span className="hu nb">{priceLabel(s)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="gp">
              <legend className="t3" style={{ marginBottom: 16 }}>Who with?</legend>
              <div className="chs">
                {!training && <Chip name="tier" value="" checked={actualTier === ""} onPick={() => setTier("")}>Whoever’s free<small>The most choice of times</small></Chip>}
                {service.tiers.map((t) => (
                  <Chip key={t} name="tier" value={t} checked={actualTier === t} onPick={() => setTier(t)}>{tierNames[t].name}<small>{t === "apprentice" ? "With a mentor" : t === "senior" ? "Cut and colour" : "Colour credentials"}</small></Chip>
                ))}
              </div>
              {actualTier === "apprentice" && (
                <div className="note st" style={{ gap: 14 }}>
                  <p>Your stylist is in training. A mentor checks the work before, during and after, so allow longer than usual. We only offer times when both are in.</p>
                  <label className="ag"><input type="checkbox" name="mentor" checked={mentor} onChange={(e) => setMentor(e.target.checked)} {...field("mentor")} /><span>That’s fine by me.</span></label>
                  <Problem field="mentor" errors={errors} />
                </div>
              )}
            </fieldset>
            <div className="go"><button type="button" className="cta" onClick={next}>{needsTest ? "On to your patch test" : "Choose a day"}</button></div>
          </section>

          {/* 2. Patch test */}
          <section {...at(2)}>
            <div className="step-hd">
              <Heading caps="First," soft="a patch test" />
              <p className="hu w">You’ll need one if you’re new to us, or it’s been more than three weeks. It’s a dab behind the ear, it takes under two minutes, and it keeps you safe.</p>
            </div>
            <PatchTestWindow />
            <fieldset className="rows">
              <legend className="sr">How would you like to do your patch test?</legend>
              <div>
                <label className="opt"><input type="radio" name="patch" value="first" checked={patch === "first"} onChange={() => setPatch("first")} data-field="patch" /><span><span className="t3">Have one here first</span><br /><span className="hu">{slots.length ? "Walk in, or pick a time." : "Just walk in. No appointment needed."}</span></span></label>
                {patch === "first" && (
                  <div className="gp" style={{ padding: "2px 0 24px 38px" }}>
                    <div className="chs" role="radiogroup" aria-label="Patch test time">
                      {tests.map((t, i) => <Chip key={t.value} name="test" value={t.value} checked={t.value === test} onPick={() => setTest(t.value)} field={i ? undefined : "test"}>{testLabel(t)}</Chip>)}
                    </div>
                    {window && <p className="sm hu">Your colour can then be any day up to <b style={{ fontWeight: 500, color: "var(--espresso)" }}>{longDay(window.lastDay)}</b>. We’ll only show days it covers.</p>}
                  </div>
                )}
              </div>
              <div>
                <label className="opt"><input type="radio" name="patch" value="ask" checked={patch === "ask"} onChange={() => setPatch("ask")} /><span><span className="t3">Ask the salon to check</span><br /><span className="hu">If you’ve had one with us in the last three weeks.</span></span></label>
                {patch === "ask" && <p className="note" style={{ margin: "2px 0 24px 38px" }}>We’ll keep your time and ring you. It isn’t confirmed until we’ve found your test.</p>}
              </div>
              <div>
                <label className="opt"><input type="radio" name="patch" value="only" checked={only} onChange={() => { setPatch("only"); if (slots[0] && !slots.some((t) => t.value === test)) setTest(slots[0].value); }} /><span><span className="t3">Just the patch test for now</span><br /><span className="hu">Come back for your appointment when you’re ready.</span></span></label>
                {only && (
                  <div className="gp" style={{ padding: "2px 0 24px 38px" }}>
                    {slots.length > 0 && <div className="chs" role="radiogroup" aria-label="Patch test time">{slots.map((t, i) => <Chip key={t.value} name="test" value={t.value} checked={t.value === test} onPick={() => setTest(t.value)} field={i ? undefined : "test"}>{testLabel(t)}</Chip>)}</div>}
                    {walkIns[0] && <p className="note">No need to book{slots.length > 0 && ", if you’d rather not"}. Walk in {walkIns[0].label === "Today" ? "today" : `on ${longDay(walkIns[0].date)}`} before {hours.find((h) => h.day === weekday(walkIns[0]!.date))?.closes}, or any day we’re open.</p>}
                  </div>
                )}
              </div>
            </fieldset>
            <Problem field="test" errors={errors} /><Problem field="patch" errors={errors} />
            <p className="sm hu">Reacted to colour before? Please ring us before you book: <PhoneLink /></p>
            <div className="go">
              {!(only && !slots.length) && <button type="button" className="cta" onClick={next}>{only ? "Book the test" : "Choose a day"}</button>}
              {back(1)}
            </div>
          </section>

          {/* 3. Day and time */}
          <section {...at(3)}>
            <div className="step-hd">
              <Heading caps="Pick" soft="your time" />
              <p className="hu w">{live ? "These times are free now." : "Tell us what suits and we’ll ring to settle the exact time."}{window && !only && patch === "first" ? ` Your patch test covers you until ${longDay(window.lastDay)}.` : ""}</p>
            </div>
            {notice && step === 3 && <p className="note note--alert" role="alert">{notice}</p>}
            {times ? (
              <>
                <fieldset className="gp" aria-busy={looking}>
                  <legend className="t3" style={{ marginBottom: 16 }}>{times.days[0] ? monthOf(times.date ?? times.days[0].date) : "Day"}</legend>
                  <div className="chs chs--4">
                    {times.days.map((d, i) => (
                      <Chip key={d.date} name="date" value={d.date} className="day" checked={d.date === date} disabled={d.state !== "open"} onPick={() => setDate(d.date)} field={i ? undefined : "date"} column={i ? undefined : hours.findIndex((h) => h.day === weekday(d.date)) + 1}>
                        <small>{weekday(d.date).slice(0, 3)}</small><b>{Number(d.date.slice(8))}</b><small>{d.state === "full" ? "Full" : d.state === "needs-test" ? "New test" : `to ${d.closes}`}</small>
                      </Chip>
                    ))}
                  </div>
                  <Problem field="date" errors={errors} />
                  <div className="go sm">
                    {from && <button type="button" className="ln" onClick={() => setFrom(null)}>Back to the first dates</button>}
                    {times.days.length > 0 && <button type="button" className="ln" onClick={() => setFrom(times.days.at(-1)!.date)}>Later dates</button>}
                    {times.days.some((d) => d.state === "needs-test") && <span className="hu">“New test” days fall outside your patch test.</span>}
                  </div>
                </fieldset>
                <fieldset className="gp">
                  <legend className="t3" style={{ marginBottom: 16 }}>{date ? longDay(date) : "Time"}</legend>
                  {times.times.length ? groupTimes(times).map(([name, list]) => (
                    <div key={name} className="gp" style={{ gap: 10 }}>
                      {live && <p className="sm hu">{name}</p>}
                      <div className="chs chs--4">
                        {list.map((t, i) => <Chip key={t.value} name="time" value={t.value} checked={t.value === time} onPick={() => setTime(t.value)} field={i ? undefined : "time"}>{t.label}</Chip>)}
                      </div>
                    </div>
                  )) : <p className="hu">Nothing free on those days. Try later dates, or ring <PhoneLink /> and we’ll put you on the waiting list.</p>}
                  <Problem field="time" errors={errors} />
                </fieldset>
              </>
            ) : <p className="note note--alert" role="alert">We can’t reach the diary just now. Try again in a minute, or ring <PhoneLink />.</p>}
            {(hospitality.drinks || hospitality.dogs) && (
              <fieldset className="gp">
                <legend className="t3" style={{ marginBottom: 16 }}>While you’re here</legend>
                {hospitality.drinks && <div className="chs">{drinks.map((d) => <Chip key={d} name="drink" value={d} checked={d === drink} onPick={() => setDrink(d)}>{d}</Chip>)}</div>}
                {hospitality.dogs && <label className="sw"><span>I’m bringing my dog<br /><span className="sm hu">Calm dogs are very welcome. It can get busy.</span></span><input type="checkbox" name="dog" checked={dog} onChange={(e) => setDog(e.target.checked)} /></label>}
              </fieldset>
            )}
            <div className="go"><button type="button" className="cta" onClick={next} disabled={looking}>Your details</button>{back(needsTest ? 2 : 1)}</div>
          </section>

          {/* 4. Details, card and policy */}
          <section {...at(4)}>
            <div className="step-hd">
              <Heading caps="Nearly" soft="there" />
              {hold && !only && <p className="hu w">We’re holding {shortDay(date)} at {slot?.label} for you until {clockOf(hold.expiresAt)}.</p>}
            </div>
            {notice && step === 4 && <p className="note note--alert" role="alert">{notice}</p>}
            <fieldset>
              <legend className="t3" style={{ marginBottom: 22 }}>How do we reach you?</legend>
              <div className="fds">
                {([["first", "First name", "given-name", "text"], ["last", "Last name", "family-name", "text"], ["mobile", "Mobile", "tel", "tel"], ["email", "Email, if you’d like a copy", "email", "email"]] as const).map(([name, label, complete, type]) => (
                  <div key={name}><label className="fd">{label}<input type={type} name={name} autoComplete={complete} value={who[name]} onChange={(e) => setWho({ ...who, [name]: e.target.value })} {...field(name)} /></label><Problem field={name} errors={errors} /></div>
                ))}
                <label className="fd all">Anything we should know?<input type="text" name="notes" value={who.notes} onChange={(e) => setWho({ ...who, notes: e.target.value })} /></label>
              </div>
            </fieldset>
            {!only && (
              <>
                <fieldset>
                  <legend className="t3" style={{ marginBottom: 18 }}>Hold your time</legend>
                  <div className="rows">
                  {live && cardsOnline && (
                    <>
                      <div>
                        <label className="opt"><input type="radio" name="pay" value="card" checked={pay === "card"} onChange={() => setPay("card")} /><span><span className="t3">Save a card</span><br /><span className="hu">Nothing is taken today. We only use it for a late cancellation or a missed visit.</span></span></label>
                        {pay === "card" && intent && <div style={{ paddingBottom: 24 }}><CardField ref={card} intent={intent} kind="card" /></div>}
                      </div>
                      <div>
                        <label className="opt"><input type="radio" name="pay" value="deposit" checked={pay === "deposit"} onChange={() => setPay("deposit")} /><span><span className="t3">Pay a deposit instead</span><br /><span className="hu">Taken now, and off your bill.</span></span></label>
                        {pay === "deposit" && intent && <div style={{ paddingBottom: 24 }}><CardField ref={card} intent={intent} kind="deposit" /></div>}
                      </div>
                    </>
                  )}
                  <label className="opt"><input type="radio" name="pay" value="by-phone" checked={pay === "by-phone"} onChange={() => setPay("by-phone")} /><span><span className="t3">By phone</span><br /><span className="hu">We’ll ring to take a card or a deposit. Your time is confirmed then.</span></span></label>
                  </div>
                </fieldset>
                <div className="gp">
                  <h3 className="t3">If your plans change</h3>
                  <Cancellation />
                  <p className="note">Cancellations are by phone only: <PhoneLink />.{freeBy && ` There’s no charge until ${clockOf(freeBy)} on ${longDay(salonDay(freeBy))}.`}</p>
                  <label className="ag"><input type="checkbox" name="terms" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} {...field("terms")} /><span>I’ve read and agree to the cancellation policy, including how my card or deposit may be used.<br /><span className="sm hu">Version {props.policyVersion}, {props.policyFrom}. {props.policy}</span></span></label>
                  <Problem field="terms" errors={errors} />
                </div>
              </>
            )}
            <div className="go">
              <button type="submit" className="cta" disabled={sending}>{sending ? "Sending" : only ? "Book the test" : !live ? "Send request" : pay === "card" ? "Save card and book" : pay === "deposit" ? "Pay deposit and book" : "Ask for this time"}</button>
              {back(only ? 2 : 3)}
            </div>
          </section>
        </form>
      </div>

      <aside className="sum dk" aria-label="Your booking so far">
        <div className="sum-in">
          {props.picture}
          <div className="st" style={{ gap: 6 }}><p className="t3">{only ? "Patch test" : service.name}</p><p className="sm hu">{only ? "Under two minutes" : `${priceLabel(service)} — ${PRICE_TERMS}`}</p></div>
          <dl className="rows">{summary.map(([k, v]) => <div key={k} className="kv"><dt className="hu">{k}</dt><dd>{v}</dd></div>)}</dl>
          <p className="sm hu">Rather talk it through?<br /><a className="ln" href={phone.href}>{phone.label}</a></p>
        </div>
      </aside>
    </main>
  );
}

const clockOf = (at: string | Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }).format(new Date(at));

function groupTimes(times: Times): [string, Times["times"]][] {
  if (!times.times.every((t) => /^\d+$/.test(t.value))) return [["", times.times]];
  const groups = new Map<string, Times["times"]>();
  for (const t of times.times) {
    const name = partOfDay(Number(t.value));
    groups.set(name, [...(groups.get(name) ?? []), t]);
  }
  return [...groups];
}

function Heading({ caps, soft, first }: { caps: string; soft: string; first?: boolean }) {
  const Tag = first ? "h1" : "h2";
  return <Tag className="t1" tabIndex={-1}><span><b>{caps}</b></span> <span><em>{soft}</em></span></Tag>;
}

function Chip({ name, value, checked, disabled, onPick, className = "", field, column, children }: { name: string; value: string; checked: boolean; disabled?: boolean; onPick: () => void; className?: string; field?: string; column?: number; children: ReactNode }) {
  return (
    <label className={`ch ${className}`} style={column && column > 1 ? { gridColumnStart: column } : undefined}>
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={onPick} data-field={field} />
      <span>{children}</span>
    </label>
  );
}

function Answer({ state, heading, service, only, onChange }: { state: BookingState; heading: React.Ref<HTMLHeadingElement>; service: string; only: boolean; onChange: () => void }) {
  const title = (caps: string, soft: string) => <h2 className="t1" tabIndex={-1} ref={heading}><span><b>{caps}</b></span> <span><em>{soft}</em></span></h2>;
  if (state.status === "made" || state.status === "test-made") {
    const { reference, confirmed, day, time } = state.made;
    const test = state.status === "test-made";
    return (
      <div className="st st--3 step-done" role="status">
        {confirmed ? title("You’re", "booked in") : title("We’ve got", "your request")}
        <div className="dk box st" style={{ gap: 6 }}>
          {reference && <p className="sm hu">{reference}</p>}
          {day && <p className="se" style={{ fontSize: 34, lineHeight: 1.2 }}>{longDay(day)}{time && `, ${time}`}</p>}
          <p>{test ? "Patch test" : service}</p>
        </div>
        <p className="hu w">{test ? "It takes under two minutes. Come back for colour from 48 hours later." : confirmed ? "We’ll send you a reminder two days before." : "It isn’t confirmed yet. We’ll ring to check your patch test or take your card, and your time is kept until then."}</p>
        <p className="hu w">Need to change it? Please ring <PhoneLink />.</p>
      </div>
    );
  }
  const email = "email" in state ? state.email : null;
  return (
    <div className="st st--3 step-done" role="status">
      {state.status === "sent" ? title("Thank you.", "We’ve got it") : state.status === "handoff" ? title("One last", "thing") : title("That didn’t", "go through")}
      <p className="hu w">
        {state.status === "sent"
          ? `We’ll ring you to settle ${only ? "your patch test" : "the time and take a card or deposit. Only then is it booked"}.`
          : state.status === "handoff"
            ? "Your request is written out as an email, ready for you to send. We’ll ring you when it arrives."
            : "Something went wrong at our end, and nothing has been booked. You can send the same details as an email, or ring us."}
      </p>
      <div className="go">
        {email && <a className="cta" href={email}>Open the email</a>}
        <button type="button" className="ln sm" onClick={onChange}>Change something</button>
      </div>
      <p className="hu">Or ring <PhoneLink />.</p>
    </div>
  );
}
