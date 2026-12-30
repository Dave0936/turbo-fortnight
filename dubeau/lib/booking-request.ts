import { cancellationPolicy } from "@/content/policies";
import { findService, type Service } from "@/content/services";
import { site } from "@/content/site";
import { longDay } from "@/lib/clock";
import { readTestOption } from "@/lib/booking-times";
import type { StylistTier } from "@/lib/salon/contract";

export type PatchPath = "first" | "ask" | "only";

export type Draft = {
  service: Service;
  tier: StylistTier | null;
  patch: PatchPath | null;
  test: { date: string; startMin: number | null } | null;
  mentorCheckSeen: boolean;
  date: string;
  /** Minutes after midnight, or a part of the day when no diary is connected. */
  time: string;
  stylistId: string | null;
  drink: string | null;
  dog: boolean;
  notes: string;
  client: { firstName: string; lastName: string; mobile: string; email: string };
  pay: "card" | "deposit" | "by-phone";
  holdId: string | null;
  intentId: string | null;
  policyVersion: number;
};

export type Field = "service" | "mentor" | "patch" | "test" | "date" | "time" | "first" | "last" | "mobile" | "email" | "terms";
export type FieldErrors = Partial<Record<Field, string>>;

/** Which step each field is asked on, so a problem can take you back to it. */
export const stepOf: Record<Field, 1 | 2 | 3 | 4> = {
  service: 1, mentor: 1, patch: 2, test: 2, date: 3, time: 3, first: 4, last: 4, mobile: 4, email: 4, terms: 4,
};

export const messages: Record<Field, string> = {
  service: "Choose what you’d like done.",
  mentor: "Please tick to say you’re happy with this.",
  patch: "Choose how you’d like to do your patch test.",
  test: "Choose a time for your patch test.",
  date: "Choose a day.",
  time: "Choose a time.",
  first: "Tell us your first name.",
  last: "Tell us your last name.",
  mobile: "Enter a phone number we can ring, with its area code.",
  email: "That email doesn’t look right. Check it, or leave it blank.",
  terms: "Please read the policy and tick the box.",
};

const text = (form: FormData, key: string, max: number) => {
  const value = form.get(key);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
};

const tiers: readonly string[] = ["colour-master", "senior", "apprentice"];

export function readDraft(form: FormData): { ok: true; draft: Draft } | { ok: false; errors: FieldErrors } {
  const bad = new Set<Field>();
  const service = findService(text(form, "service", 80));
  if (!service) bad.add("service");

  const tierValue = text(form, "tier", 20);
  const tier = tiers.includes(tierValue) ? (tierValue as StylistTier) : null;
  const training = tier === "apprentice" || service?.tiers.join() === "apprentice";
  if (training && form.get("mentor") !== "on") bad.add("mentor");

  const path = text(form, "patch", 10);
  const patch = service?.requiresPatchTest ? (["first", "ask", "only"].includes(path) ? (path as PatchPath) : null) : null;
  if (service?.requiresPatchTest && !patch) bad.add("patch");
  const test = patch === "first" || patch === "only" ? readTestOption(text(form, "test", 40)) : null;
  if ((patch === "first" || patch === "only") && !test) bad.add("test");

  const only = patch === "only";
  const date = text(form, "date", 10);
  const time = text(form, "time", 10);
  if (!only && !/^\d{4}-\d\d-\d\d$/.test(date)) bad.add("date");
  if (!only && !/^(\d{1,4}|morning|afternoon|evening)$/.test(time)) bad.add("time");

  const client = { firstName: text(form, "first", 60), lastName: text(form, "last", 60), mobile: text(form, "mobile", 30), email: text(form, "email", 120) };
  if (!client.firstName) bad.add("first");
  if (!client.lastName) bad.add("last");
  if (client.mobile.replace(/\D/g, "").length < 10) bad.add("mobile");
  if (client.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(client.email)) bad.add("email");
  if (!only && form.get("terms") !== "on") bad.add("terms");

  if (!service || bad.size) return { ok: false, errors: Object.fromEntries([...bad].map((f) => [f, messages[f]])) };
  const pay = text(form, "pay", 10);
  return {
    ok: true,
    draft: {
      service, tier, patch, test, mentorCheckSeen: training, date, time, client,
      stylistId: text(form, "stylist", 60) || null,
      drink: text(form, "drink", 40) || null,
      dog: form.get("dog") === "on",
      notes: text(form, "notes", 1000),
      pay: pay === "card" || pay === "deposit" ? pay : "by-phone",
      holdId: text(form, "hold", 60) || null,
      intentId: text(form, "intent", 120) || null,
      policyVersion: Number(text(form, "policy", 6)) || cancellationPolicy.version,
    },
  };
}

const tierWords: Record<StylistTier, string> = { "colour-master": "a Colour Master", senior: "a senior stylist", apprentice: "an apprentice, checked by a mentor" };

/** A pre-written email, for when no booking system is connected. */
export function bookingEmail(draft: Draft): string {
  const { service, client } = draft;
  const subject = draft.patch === "only" ? "Patch test request" : `Appointment request: ${service.name}`;
  const lines = [
    "Hello,", "",
    draft.patch === "only" ? "I would like a patch test." : `I would like to book: ${service.name}`,
    ...(draft.patch !== "only" ? [`When: ${longDay(draft.date)}, ${draft.time}`] : []),
    ...(draft.tier ? [`With: ${tierWords[draft.tier]}`] : []),
    ...(draft.patch === "first" ? [`I’ll come in for a patch test on ${longDay(draft.test!.date)}.`] : []),
    ...(draft.patch === "ask" ? ["I’ve had a patch test with you in the last 3 weeks. Please check."] : []),
    ...(draft.drink ? [`To drink: ${draft.drink}`] : []),
    ...(draft.dog ? ["I’ll be bringing my dog."] : []),
    ...(draft.notes ? [`Worth knowing: ${draft.notes}`] : []),
    "",
    ...(draft.patch !== "only" ? [`I agree to the cancellation policy, version ${draft.policyVersion}.`, ""] : []),
    `${client.firstName} ${client.lastName}`, client.mobile, ...(client.email ? [client.email] : []),
  ];
  return `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\r\n"))}`;
}
