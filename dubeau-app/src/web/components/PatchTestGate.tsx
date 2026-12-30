/**
 * Shown when a colour service is chosen and no patch test covers the visit.
 * There is no way past it: every route out is a test, a check by the salon, a
 * different day, a service without colour, or a phone call.
 *
 *   const gate = patchTestGate({ needsPatchTest, appointment, tests });
 *   if (!gate.open) return <PatchTestGateModal gate={gate} … />;
 *
 * Use PatchTestGate as the page at /book/patch-test, and PatchTestGateModal over
 * the time picker.
 */
import { useState, type ReactNode } from "react";
import { formatTime, salonInstant } from "../../shared/calendar";
import type { PatchTestChoice, PatchTestSlots } from "../../shared/contract";
import { coverage, salonDay, type Gate, type PatchTest } from "../../shared/patch-test";
import { clock, dayMonth, longDay, shortDay } from "../../shared/when";
import { Icon } from "./Icon";
import { PhoneLink, useSalonPhone, type Phone } from "./SalonPhone";
import { ErrorText, Modal, SkeletonRows, useLoad } from "./ui";

export type ClosedGate = Extract<Gate, { open: false }>;
export type GateChoice = Extract<PatchTestChoice, { kind: "book" | "walk-in" | "ask" }>;

export type PatchTestGateProps = {
  gate: ClosedGate;
  tests: readonly PatchTest[];
  onChoose: (choice: GateChoice) => void;
  /** Back to the service list. */
  onOtherService: () => void;
  /** Back to the days. Leave out where no day has been picked yet. */
  onOtherDay?: () => void;
  now?: Date;
};

type Slots = { data: PatchTestSlots | null; error: string | null; reload: () => void };

/** The heading in two parts, plus the words under it. */
export function gateWords(gate: ClosedGate, tests: readonly PatchTest[], now: Date): { title: [string, string]; body: string } {
  const latest = [...tests].sort((a, b) => +new Date(b.at) - +new Date(a.at))[0];
  if (gate.because === "reaction")
    return {
      title: ["Please ring", "us first"],
      body: "Your record says you've reacted to colour before, so we don't book colour online for you. Ring us and we'll talk it through.",
    };
  if (gate.because === "none" || !latest)
    return {
      title: ["First,", "a patch test"],
      body: "This service uses colour, and we don't have a current patch test for you. It's a dab behind the ear, it takes under two minutes, and it keeps you safe.",
    };
  const { from, lastDay } = coverage(latest);
  if (gate.because === "too-soon")
    return {
      title: ["Your test needs", "48 hours"],
      body: `Your test is ${dayMonth(latest.at)} at ${clock(latest.at)}, so colour can go on from ${longDay(from)}, ${clock(from)}, up to ${longDay(lastDay)}.`,
    };
  if (salonDay(now) <= lastDay)
    return {
      title: ["Your test runs out", "before then"],
      body: `It was on ${dayMonth(latest.at)}, so it covers you up to ${longDay(lastDay)}. Pick an earlier day, or have a new test first.`,
    };
  return {
    title: ["Your last test", "has run out"],
    body: `It was on ${dayMonth(latest.at)}, and a patch test lasts three weeks. You'll need a new one before we can put colour on.`,
  };
}

export function PatchTestGate(props: PatchTestGateProps) {
  const { title } = gateWords(props.gate, props.tests, props.now ?? new Date());
  return (
    <GateWithSlots
      {...props}
      heading={
        <h1 className="db-t1">
          {title[0]}
          <br />
          <em>{title[1]}</em>
        </h1>
      }
    />
  );
}

export function PatchTestGateModal({ onClose, ...props }: PatchTestGateProps & { onClose: () => void }) {
  const { title } = gateWords(props.gate, props.tests, props.now ?? new Date());
  return (
    <Modal title={title.join(" ")} onClose={onClose}>
      <GateWithSlots {...props} />
    </Modal>
  );
}

function GateWithSlots(props: PatchTestGateProps & { heading?: ReactNode }) {
  const slots = useLoad<PatchTestSlots>(props.gate.because === "reaction" ? null : "/patch-tests/availability");
  return <PatchTestGateView {...props} slots={slots} phone={useSalonPhone()} />;
}

const FIRST = 3;

export function PatchTestGateView(props: PatchTestGateProps & { slots: Slots; phone: Phone; heading?: ReactNode }) {
  const { gate, tests, slots, phone, heading, onChoose, onOtherService, onOtherDay } = props;
  const now = props.now ?? new Date();
  const { body } = gateWords(gate, tests, now);
  // An old or badly timed test is explained first. With no test, go straight to the choices.
  const [step, setStep] = useState<"why" | "choose">(gate.because === "none" ? "choose" : "why");
  const [path, setPath] = useState<"test" | "ask">("test");
  const [picked, setPicked] = useState<GateChoice | null>(null);
  const [all, setAll] = useState(false);

  const other = (
    <button type="button" className="db-link" onClick={onOtherService}>
      Choose something without colour
    </button>
  );

  if (gate.because === "reaction")
    return (
      <div className="db db-gate">
        {heading}
        <p>{body}</p>
        <div className="db-foot">
          <a className="db-btn" href={`tel:${phone.e164}`}>
            <Icon name="phone" size={18} /> Call {phone.display}
          </a>
          {other}
        </div>
      </div>
    );

  if (step === "why") {
    const latest = [...tests].sort((a, b) => +new Date(b.at) - +new Date(a.at))[0]!;
    const { from, lastDay } = coverage(latest);
    const start = (next: "test" | "ask") => {
      setPath(next);
      setStep("choose");
    };
    const soon = gate.because === "too-soon";
    const lapsed = salonDay(now) > lastDay;
    return (
      <div className="db db-gate">
        {heading}
        <p>{body}</p>
        <figure>
          <div className="db-span" aria-hidden="true">
            <span className="wait" />
            <span />
            {!soon && <span className="gone" />}
          </div>
          <figcaption className="db-span__key">
            <span>
              {soon ? "Test" : "Tested"} {shortDay(latest.at).slice(4)}
            </span>
            {soon && <span>Ready {shortDay(from).slice(4)}</span>}
            <span>
              {lapsed ? "Ran out" : "Runs out"} {shortDay(lastDay).slice(4)}
            </span>
            {!soon && <span>{lapsed ? "Today" : "Your visit"}</span>}
          </figcaption>
        </figure>
        <div className="db-foot" style={{ gap: 10 }}>
          {!lapsed && onOtherDay && (
            <button type="button" className="db-btn" onClick={onOtherDay}>
              Pick another day
            </button>
          )}
          <button type="button" className={`db-btn${!lapsed && onOtherDay ? " db-btn--line" : ""}`} onClick={() => start("test")}>
            Book a new patch test
          </button>
          {lapsed && (
            <button type="button" className="db-btn db-btn--line" onClick={() => start("ask")}>
              Ask the salon to check
            </button>
          )}
          {other}
        </div>
      </div>
    );
  }

  const walkIn = slots.data?.walkIn ?? null;
  const times = slots.data?.slots ?? [];
  const offered: { label: string; choice: GateChoice; at: Date }[] = [
    ...(walkIn
      ? [
          {
            label: walkIn.date === salonDay(now) ? "Walk in today" : `Walk in ${shortDay(walkIn.date)}`,
            choice: { kind: "walk-in" as const, date: walkIn.date },
            // The latest they could be tested, so the dates we promise always hold.
            at: salonInstant(walkIn.date, walkIn.untilMin),
          },
        ]
      : []),
    ...times.map((t) => ({
      label: `${shortDay(t.date)}, ${formatTime(t.startMin)}`,
      choice: { kind: "book" as const, date: t.date, startMin: t.startMin },
      at: salonInstant(t.date, t.startMin),
    })),
  ];
  const shown = all ? offered : offered.slice(0, FIRST + 1);
  const same = (a: GateChoice, b: GateChoice | null) => JSON.stringify(a) === JSON.stringify(b);
  const mine = offered.find((o) => same(o.choice, picked));
  const covered = mine && coverage({ at: mine.at.toISOString() });

  return (
    <div className="db db-gate">
      {heading}
      <p>{body}</p>
      <figure aria-label="A patch test counts from 48 hours until 3 weeks after it is done">
        <div className="db-span" aria-hidden="true">
          <span className="wait" />
          <span />
        </div>
        <figcaption className="db-span__key">
          <span>
            48 hours
            <br />
            to settle
          </span>
          <span>
            Ready for colour, up to 3 weeks
            <br />
            after your test
          </span>
        </figcaption>
      </figure>

      <div className="db-rows" role="radiogroup" aria-label="How would you like to do this?">
        <div>
          <label className="db-opt">
            <input type="radio" name="patch-test-path" checked={path === "test"} onChange={() => setPath("test")} />
            <span>
              <span className="db-t3" style={{ display: "block" }}>
                Have one here first
              </span>
              <span className="db-s">Walk in, or pick a time.</span>
            </span>
          </label>
          {path === "test" && (
            <div className="db-more">
              {slots.error ? (
                <>
                  <ErrorText error={slots.error} />
                  <button type="button" className="db-btn db-btn--line db-btn--sm" onClick={slots.reload}>
                    Try again
                  </button>
                </>
              ) : !slots.data ? (
                <SkeletonRows n={2} h={46} />
              ) : !offered.length ? (
                <p className="db-note">
                  <Icon name="phone" size={20} />
                  <span>
                    No test times are free online just now. Ring us and we'll find you one: <PhoneLink phone={phone} />
                  </span>
                </p>
              ) : (
                <>
                  <div className="db-pairs">
                    {shown.map((o) => (
                      <button key={o.label} type="button" className="db-slot" aria-pressed={same(o.choice, picked)} onClick={() => setPicked(o.choice)}>
                        {o.label}
                      </button>
                    ))}
                  </div>
                  {offered.length > shown.length && (
                    <button type="button" className="db-link" style={{ alignSelf: "flex-start" }} onClick={() => setAll(true)}>
                      More times
                    </button>
                  )}
                  <p className="db-s" aria-live="polite">
                    {covered && (
                      <>
                        {picked?.kind === "walk-in" && walkIn && `Come in any time before ${formatTime(walkIn.untilMin)}. `}
                        Your colour can then be any time from{" "}
                        <b>
                          {longDay(covered.from)}, {clock(covered.from)}
                        </b>{" "}
                        to <b>{longDay(covered.lastDay)}</b>.
                      </>
                    )}
                  </p>
                </>
              )}
            </div>
          )}
        </div>
        <div>
          <label className="db-opt">
            <input type="radio" name="patch-test-path" checked={path === "ask"} onChange={() => setPath("ask")} />
            <span>
              <span className="db-t3" style={{ display: "block" }}>
                Ask the salon to check
              </span>
              <span className="db-s">If you've had one with us that isn't showing.</span>
            </span>
          </label>
          {path === "ask" && (
            <div className="db-more">
              <p className="db-note db-note--wait">
                <Icon name="clock" size={20} />
                <span>We'll hold your time and ring you. It isn't confirmed until we've found your test.</span>
              </p>
            </div>
          )}
        </div>
      </div>

      <p className="db-s">
        Reacted to colour before? Please ring us before booking: <PhoneLink phone={phone} />
      </p>
      <div className="db-foot">
        {path === "test" ? (
          <button type="button" className="db-btn" disabled={!mine} onClick={() => mine && onChoose(mine.choice)}>
            Book test and choose a time
          </button>
        ) : (
          <button type="button" className="db-btn" onClick={() => onChoose({ kind: "ask" })}>
            Hold a time while you check
          </button>
        )}
        {path === "test" && !mine && offered.length > 0 && <p className="db-s">Please pick a test time first.</p>}
        {other}
      </div>
    </div>
  );
}
