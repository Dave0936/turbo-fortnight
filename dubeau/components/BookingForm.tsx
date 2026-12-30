"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Image from "next/image";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { requestBooking, type BookingState } from "@/app/book/actions";
import { PRICE_TERMS, priceLabel, type Service } from "@/content/services";
import { hours, site } from "@/content/site";
import type { ResolvedImage } from "@/lib/images";
import { MOTION_OK, slashWipe } from "@/lib/motion";

gsap.registerPlugin(useGSAP);

type Look = { service: Service; image: ResolvedImage };

const legend = "mb-4 text-chapter";
const mark = "size-4.5 flex-none accent-espresso";
const field =
  "h-11.5 w-full rounded-none border-0 border-b border-field bg-transparent p-0 text-lg aria-invalid:border-b-2 aria-invalid:border-umber";

function Problem({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-2 text-meta font-medium text-umber">
      {children}
    </p>
  );
}

export function BookingForm({ looks, initial }: { looks: Look[]; initial: string }) {
  const [state, submit, pending] = useActionState<BookingState, FormData>(requestBooking, {
    status: "idle",
  });
  const [chosenId, setChosenId] = useState(initial);
  const [patch, setPatch] = useState<"arrange" | "recent">("arrange");
  const [editing, setEditing] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const reply = useRef<HTMLHeadingElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  const { service, image } = looks.find((look) => look.service.id === chosenId) ?? looks[0];
  const errors = state.status === "invalid" ? state.errors : {};
  const answered = state.status !== "idle" && state.status !== "invalid" && !editing;

  // Take the reader to whatever the reply is: the first problem, or the answer.
  useEffect(() => {
    if (state.status === "invalid") {
      form.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    } else if (state.status !== "idle") {
      reply.current?.focus();
    }
  }, [state]);

  // Each new choice is uncovered along the logo's slash.
  useGSAP(
    () => {
      if (first.current) {
        first.current = false;
        return;
      }
      if (picture.current && window.matchMedia(MOTION_OK).matches) slashWipe(picture.current).timeScale(1.7);
    },
    { dependencies: [chosenId], revertOnUpdate: true },
  );

  const invalid = (key: keyof typeof errors) =>
    errors[key]
      ? { "aria-invalid": true as const, "aria-describedby": `${key}-problem` }
      : undefined;

  return (
    <>
      <div className="grid content-start gap-12 max-lg:order-3 lg:col-span-7 lg:col-start-1 lg:row-start-2">
        <p className="max-w-130">
          Send us the outline. We phone back to settle the time and take a card or deposit, and only
          then is it booked.
        </p>

        {answered && <Reply state={state} heading={reply} onEdit={() => setEditing(true)} />}

        <form
          ref={form}
          action={submit}
          onSubmit={(event) => {
            // Submitting by hand keeps what was typed if something needs fixing.
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            setEditing(false);
            startTransition(() => submit(data));
          }}
          noValidate
          hidden={answered}
          className="grid gap-13 [&[hidden]]:hidden"
        >
          <fieldset>
            <legend className={legend}>What would you like?</legend>
            <div className="border-b border-rule">
              {looks.map((look) => (
                <label
                  key={look.service.id}
                  className="flex min-h-13.5 cursor-pointer items-center gap-4.5 border-t border-rule transition-colors duration-500 ease-damped hover:text-umber"
                >
                  <input
                    type="radio"
                    name="service"
                    value={look.service.id}
                    checked={look.service.id === service.id}
                    onChange={() => setChosenId(look.service.id)}
                    className={mark}
                  />
                  <span className="font-display text-[1.6875rem] font-medium leading-[1.2]">
                    {look.service.name}
                  </span>
                </label>
              ))}
            </div>
            <Problem id="service-problem">{errors.service}</Problem>
          </fieldset>

          {service.colour && (
            <fieldset>
              <legend className={legend}>Your patch test</legend>
              <p className="mb-4.5 max-w-130">
                Colour needs one between 48 hours and 3 weeks before the appointment.
              </p>
              <div className="grid gap-1">
                <label className="flex min-h-12 cursor-pointer items-center gap-4.5">
                  <input
                    type="radio"
                    name="patch"
                    value="arrange"
                    checked={patch === "arrange"}
                    onChange={() => setPatch("arrange")}
                    className={mark}
                    {...invalid("patch")}
                  />
                  Please arrange one for me
                </label>
                <label className="flex min-h-12 cursor-pointer items-center gap-4.5">
                  <input
                    type="radio"
                    name="patch"
                    value="recent"
                    checked={patch === "recent"}
                    onChange={() => setPatch("recent")}
                    className={mark}
                  />
                  I have had one with you in the last 3 weeks
                </label>
              </div>
              <Problem id="patch-problem">{errors.patch}</Problem>
            </fieldset>
          )}

          <fieldset>
            <legend className={legend}>When suits you?</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {hours.map((slot, i) => (
                <label
                  key={slot.day}
                  className="flex min-h-14 cursor-pointer items-center gap-3.5 border border-field px-4 py-1.5 transition-colors duration-500 ease-damped hover:border-umber has-checked:border-espresso"
                >
                  <input
                    type="radio"
                    name="day"
                    value={slot.day}
                    defaultChecked={i === 0}
                    className={mark}
                    {...(i === 0 ? invalid("day") : undefined)}
                  />
                  <span className="leading-[1.3]">
                    {slot.day}
                    <br />
                    <span className="text-sm text-muted">to {slot.closes}</span>
                  </span>
                </label>
              ))}
            </div>
            <Problem id="day-problem">{errors.day}</Problem>
          </fieldset>

          <fieldset>
            <legend className={legend}>How do we reach you?</legend>
            <div className="grid gap-x-6 gap-y-7 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="text-meta">
                  Name
                </label>
                <input id="name" name="name" autoComplete="name" required className={field} {...invalid("name")} />
                <Problem id="name-problem">{errors.name}</Problem>
              </div>
              <div>
                <label htmlFor="phone" className="text-meta">
                  Phone
                </label>
                <input id="phone" name="phone" type="tel" autoComplete="tel" required className={field} {...invalid("phone")} />
                <Problem id="phone-problem">{errors.phone}</Problem>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="notes" className="text-meta">
                  Anything we should know? A dog, a deadline, a previous colour.
                </label>
                <input id="notes" name="notes" maxLength={1000} className={field} />
              </div>
            </div>
          </fieldset>

          <div className="grid gap-7">
            <div>
              <label className="flex max-w-140 cursor-pointer items-start gap-4.5">
                <input type="checkbox" name="terms" required className={`${mark} mt-1.25`} {...invalid("terms")} />
                <span>
                  I understand the cancellation terms: free with 48 hours’ notice, 50% or my deposit
                  at 24 hours, 100% or my deposit on the day.
                </span>
              </label>
              <Problem id="terms-problem">{errors.terms}</Problem>
            </div>
            <div className="absolute -left-[999rem]" aria-hidden="true">
              <label>
                Leave this empty
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <button
              type="submit"
              disabled={pending}
              className="h-15 cursor-pointer justify-self-start bg-espresso px-9.5 text-base text-plaster transition-colors duration-500 ease-damped hover:bg-umber disabled:cursor-default disabled:bg-umber"
            >
              {pending ? "Sending" : "Send request"}
            </button>
          </div>
        </form>
      </div>

      <aside
        aria-label="Your choice"
        className="max-lg:order-2 max-lg:-mx-margin max-lg:grid max-lg:grid-cols-[5.75rem_minmax(0,1fr)] max-lg:items-center max-lg:gap-x-4.5 max-lg:bg-taupe max-lg:px-margin max-lg:py-4.5 lg:sticky lg:top-28 lg:col-span-4 lg:col-start-9 lg:row-start-2 lg:self-start"
      >
        <div
          ref={picture}
          className={`relative overflow-hidden max-lg:aspect-[3/4] lg:-mr-margin ${service.shape === "portrait" ? "lg:aspect-[3/4]" : "lg:aspect-video"}`}
        >
          <Image
            key={image.src}
            src={image.src}
            alt={image.alt}
            fill
            sizes="(min-width: 64rem) 37vw, 14rem"
            quality={82}
            className="object-cover"
            style={{ objectPosition: image.focus }}
          />
        </div>
        <div className="lg:mt-5" aria-live="polite">
          <p className="font-display text-[1.625rem] font-medium leading-[1.1] lg:text-[2.1875rem]">
            {service.name}
          </p>
          <p className="mt-1 max-lg:text-meta lg:mt-4">
            {priceLabel(service)} <span className="text-muted-taupe">— {PRICE_TERMS}</span>
          </p>
        </div>
      </aside>
    </>
  );
}

function Reply({
  state,
  heading,
  onEdit,
}: {
  state: BookingState;
  heading: React.RefObject<HTMLHeadingElement | null>;
  onEdit: () => void;
}) {
  if (state.status === "idle" || state.status === "invalid") return null;
  const [booking] = site.phones;
  const phone = (
    <a href={booking.href} className="quiet-link whitespace-nowrap">
      {booking.label}
    </a>
  );
  const copy = {
    sent: "Thank you. We have your request.",
    handoff: "One more step: send it to us.",
    failed: "That did not reach us.",
  }[state.status];

  return (
    <div className="grid gap-4 border-y border-rule py-10">
      <h2 ref={heading} tabIndex={-1} className="font-display text-[2.375rem] font-medium leading-[1.1] outline-none">
        {copy}
      </h2>
      {state.status === "sent" ? (
        <p className="max-w-130">
          We will phone you to confirm {state.service}. If you would sooner ring us, we are on{" "}
          {phone}.
        </p>
      ) : (
        <>
          <p className="max-w-130">
            {state.status === "failed"
              ? "Our booking system is not answering. "
              : ""}
            Your request for {state.service} is written out as an email. Send it, or ring us on{" "}
            {phone} and we will take it down.
          </p>
          <a
            href={state.email}
            className="mt-2 inline-flex h-15 items-center justify-self-start bg-espresso px-9.5 text-base text-plaster transition-colors duration-500 ease-damped hover:bg-umber"
          >
            Open the email
          </a>
        </>
      )}
      <button type="button" onClick={onEdit} className="quiet-link cursor-pointer justify-self-start py-2.5">
        Change something
      </button>
    </div>
  );
}
