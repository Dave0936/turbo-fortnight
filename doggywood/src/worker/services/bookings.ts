import { HTTPException } from "hono/http-exception";
import { addDays, formatDate, formatTime, salonInstant, salonNow } from "../../shared/calendar";
import { isEmail } from "../../shared/format";
import { firstAvailableGroomer, formatMoney, groomerFree, hasSkills, planDuration, preferredSkills, priceFor, requiredSkills, type Ctx, type DogFactors } from "../../shared/scheduling";
import { planReassignment } from "../../shared/series";
import { nextStatus, postTemplates, slotPostVars, statusLabels, statusMessage } from "../../shared/status";
import { offered, packageOf, termsNow, termsOf, type BookingTerms } from "../../shared/settings";
import { tenant } from "../../shared/tenant";
import type { Actor, Booking, Client, Dog, Groomer, GroomStatus, Intake, PaymentMethod, SizeTier } from "../../shared/types";
import { baseUrl, clientPortalEnabled, type Env } from "../env";
import { SlotTaken, type Repository } from "../repo/types";
import { notify } from "./notify";
import { loadSalon } from "./settings";

const REF = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const randomRef = () => "DW-" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => REF[b % REF.length]).join("");
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, "0")).join("");

export async function loadCtx(repo: Repository, from: string, to: string): Promise<Ctx> {
  const [salon, groomers, leave, closed, bookings] = await Promise.all([loadSalon(repo), repo.groomers.list(), repo.leave.list(), repo.closedDates.list(), repo.bookings.between(from, to)]);
  return { salon, groomers, leave, closed, bookings };
}

export const factorsOf = (b: Pick<Booking, "sizeAtBooking" | "intake">): DogFactors => ({ size: b.sizeAtBooking, temperament: b.intake.temperament, coat: b.intake.coat });

export interface CreateBookingInput {
  packageId: string;
  addOnIds?: string[];
  date: string;
  startMin: number;
  groomerId?: string | null; // null/undefined = first available
  note?: string;
  /** Staff bookings: an existing client, chosen in the admin. */
  clientId?: string;
  /** Staff bookings: skip the booking text (e.g. a walk-in standing at the desk). */
  silent?: boolean;
  owner: { firstName: string; lastName: string; mobile: string; email?: string };
  dog: { id?: string; name: string; breed: string; size: SizeTier; weightKg?: number; photoUrl?: string };
  intake: Intake;
  /** What the client was shown. If the owner has changed any of it since, they see the new version before anything is booked. */
  shown?: { total: number; deposit: number; terms: BookingTerms };
}

export async function createBooking(env: Env, repo: Repository, actor: Actor | null, input: CreateBookingInput): Promise<{ booking: Booking; dog: Dog; client: Client }> {
  const salon = await loadSalon(repo);
  const addOnIds = [...new Set(input.addOnIds ?? [])];
  const pkg = offered(salon.packages).find((p) => p.id === input.packageId);
  if (!pkg) throw new HTTPException(409, { message: "We don't offer that groom any more. Please choose another." });
  if (addOnIds.some((id) => !offered(salon.addOns).some((a) => a.id === id))) throw new HTTPException(409, { message: "We don't offer one of those add-ons any more. Please check your extras." });
  const staffBooking = !!actor && actor.role !== "client";
  if (!staffBooking && !clientPortalEnabled(env)) throw new HTTPException(403, { message: `Online booking isn't open yet. Call us on ${tenant.phone.display}.` });
  // Staff read the policy to the owner on the phone, so only online bookings must tick it.
  if (!staffBooking && !input.intake.policyAccepted) throw new HTTPException(400, { message: "Please agree to the cancellation policy" });
  if (!(staffBooking && input.clientId) && !/^\+?[0-9 ]{10,15}$/.test(input.owner.mobile)) throw new HTTPException(400, { message: "Please enter a valid UK mobile number" });
  if (input.owner.email?.trim() && !isEmail(input.owner.email)) throw new HTTPException(400, { message: "That email doesn't look right. Check it, or leave it blank." });
  const today = salonNow().date;
  if (!staffBooking && input.date > addDays(today, tenant.booking.clientHorizonDays))
    throw new HTTPException(400, { message: `Online booking is open up to ${tenant.booking.clientHorizonDays / 7} weeks ahead. Call us for later dates.` });

  const f: DogFactors = { size: input.dog.size, temperament: input.intake.temperament, coat: input.intake.coat };
  const price = priceFor(salon, pkg.id, f, addOnIds);
  const { shown } = input;
  if (!staffBooking && shown && (shown.total !== price.total || shown.deposit !== price.deposit))
    throw new HTTPException(409, { message: `Our prices have just changed. This groom is now ${formatMoney(price.total)}${price.deposit ? `, with a ${formatMoney(price.deposit)} deposit` : ""}. If that's OK, confirm again.` });
  if (!staffBooking && shown && (["cancellationHours", "keepDeposit", "wording"] as const).some((k) => shown.terms?.[k] !== termsNow(salon)[k]))
    throw new HTTPException(409, { message: "Our cancellation policy has just changed. Please read it again, then confirm." });

  // Client: the signed-in client, an existing client matched by mobile, or a new guest profile.
  const mobile = input.owner.mobile ? normaliseMobile(input.owner.mobile) : "";
  let client = staffBooking && input.clientId
    ? await repo.clients.get(input.clientId)
    : actor?.clientId
      ? await repo.clients.get(actor.clientId)
      : mobile ? (await repo.clients.list({ mobile }))[0] ?? null : null;
  if (staffBooking && input.clientId && !client) throw new HTTPException(404, { message: "Client not found" });
  const now = new Date().toISOString();
  if (!client) {
    client = await repo.clients.insert({ id: crypto.randomUUID(), firstName: input.owner.firstName.trim(), lastName: input.owner.lastName.trim(), mobile, email: input.owner.email, createdAt: now });
  }

  let dog = input.dog.id ? await repo.dogs.get(input.dog.id) : (await repo.dogs.list({ clientId: client.id })).find((d) => !d.removedAt && d.name.toLowerCase() === input.dog.name.trim().toLowerCase()) ?? null;
  if (dog?.removedAt) throw new HTTPException(404, { message: "That dog has been removed from the record" });
  if (dog && dog.clientId !== client.id) throw new HTTPException(403, { message: "That dog isn't on your profile" });
  const dogPatch = {
    name: input.dog.name.trim(),
    breed: input.dog.breed.trim(),
    size: input.dog.size,
    weightKg: input.dog.weightKg,
    temperament: input.intake.temperament,
    vaccinationNotes: input.intake.vaccinationNotes,
    vetNotes: input.intake.vetNotes,
    socialPhotoConsent: input.intake.socialPhotoConsent,
    ...(input.dog.photoUrl ? { photoUrl: input.dog.photoUrl } : {}),
  };
  dog = dog ? await repo.dogs.update(dog.id, dogPatch) : await repo.dogs.insert({ id: crypto.randomUUID(), clientId: client.id, createdAt: now, ...dogPatch });

  // Clients may hold one upcoming self-booked appointment per dog.
  if (!staffBooking) {
    const upcoming = (await repo.bookings.list({ dogId: dog.id })).filter((b) => b.date >= today && b.status === "booked" && b.source === "client");
    if (upcoming.length >= tenant.booking.maxClientUpcomingPerDog)
      throw new HTTPException(409, { message: `${dog.name} already has a booking on ${formatDate(upcoming[0].date)}. Call us to add another.` });
  }

  const plan = planDuration(salon, pkg.id, f, addOnIds);
  const req = requiredSkills(salon, pkg.id, f);
  const findGroomer = async (): Promise<Groomer> => {
    const ctx = await loadCtx(repo, input.date, input.date);
    if (input.groomerId) {
      const g = ctx.groomers.find((x) => x.id === input.groomerId);
      if (!g) throw new HTTPException(400, { message: "Unknown groomer" });
      if (!hasSkills(g, req)) throw new HTTPException(409, { message: `${g.name} isn't set up for this groom. Choose "Any" and we'll match the right groomer.` });
      const free = groomerFree(ctx, g, input.date, input.startMin, plan.totalMin);
      if (!free.ok) throw new HTTPException(409, { message: `${free.reason}. Please pick another time.` });
      return g;
    }
    const g = firstAvailableGroomer(ctx, input.date, input.startMin, plan.totalMin, req, preferredSkills(f));
    if (!g) throw new HTTPException(409, { message: `Sorry, ${formatTime(input.startMin)} on ${formatDate(input.date)} has just gone. Please pick another time.` });
    return g;
  };

  let groomer = await findGroomer();
  const booking: Booking = {
    id: crypto.randomUUID(),
    reference: randomRef(),
    accessToken: randomToken(),
    clientId: client.id,
    dogId: dog.id,
    groomerId: groomer.id,
    packageId: pkg.id,
    addOnIds,
    date: input.date,
    startMin: input.startMin,
    readyMin: input.startMin + plan.groomMin,
    endMin: input.startMin + plan.totalMin,
    status: "booked",
    source: staffBooking ? "owner" : "client",
    intake: input.intake,
    sizeAtBooking: input.dog.size,
    price,
    terms: termsNow(salon),
    depositPaid: false, // set true by the payment webhook once a provider is connected
    consultationRequired: input.intake.coat === "matted",
    note: input.note,
    statusHistory: [{ status: "booked", at: now, by: actor?.userId }],
    createdAt: now,
    updatedAt: now,
  };
  try {
    await repo.bookings.insert(booking);
  } catch (e) {
    // Somebody else took that groomer a moment ago: look again, which finds another or says the time has gone.
    if (!(e instanceof SlotTaken)) throw e;
    groomer = await findGroomer();
    booking.groomerId = groomer.id;
    await repo.bookings.insert(booking);
  }
  const link = `${baseUrl(env)}/status/${booking.id}?t=${booking.accessToken}`;
  const body = `You're booked! ${dog.name}: ${pkg.name} with ${groomer.name}, ${formatDate(booking.date)} ${formatTime(booking.startMin)}. Ready about ${formatTime(booking.readyMin)}. Doggywood, Unit 4a Craigshill Mall. Track: ${link}`;
  if (input.silent) return { booking, dog, client };
  await notify(env, repo, { channel: "sms", to: client.mobile, body, kind: "booking_confirmation", bookingId: booking.id });
  if (client.email) await notify(env, repo, { channel: "email", to: client.email, subject: `You're booked: ${dog.name}, ${formatDate(booking.date)}`, body, kind: "booking_confirmation", bookingId: booking.id });
  return { booking, dog, client };
}

export function normaliseMobile(m: string): string {
  const d = m.replace(/[^0-9+]/g, "");
  if (d.startsWith("+")) return d;
  if (d.startsWith("44")) return `+${d}`;
  if (d.startsWith("0")) return `+44${d.slice(1)}`;
  return `+44${d}`;
}

export async function setStatus(env: Env, repo: Repository, b: Booking, status: GroomStatus, by?: string, opts: { silent?: boolean; extra?: Partial<Booking> } = {}): Promise<Booking> {
  const at = new Date().toISOString();
  const updated = await repo.bookings.update(b.id, { ...opts.extra, status, statusHistory: [...b.statusHistory, { status, at, by }], updatedAt: at });
  if (opts.silent) return updated;
  const [dog, client] = await Promise.all([repo.dogs.get(b.dogId), repo.clients.get(b.clientId)]);
  const text = dog && statusMessage(status, dog.name);
  if (text && client) {
    await notify(env, repo, { channel: status === "ready_for_collection" ? "sms" : "push", to: client.mobile, body: text, kind: status === "ready_for_collection" ? "ready_for_collection" : "status_update", bookingId: b.id });
    // Push isn't wired to a provider yet, so every status also goes by SMS.
    if (status !== "ready_for_collection") await notify(env, repo, { channel: "sms", to: client.mobile, body: text, kind: "status_update", bookingId: b.id });
  }
  return updated;
}

export async function advance(env: Env, repo: Repository, b: Booking, by?: string): Promise<Booking> {
  const next = nextStatus(b.status);
  if (!next) throw new HTTPException(409, { message: `Already ${statusLabels[b.status].label.toLowerCase()}` });
  return setStatus(env, repo, b, next, by);
}

/** Cancels and returns a ready-made Facebook draft for the freed slot. */
export async function cancelBooking(env: Env, repo: Repository, b: Booking, by: string, notifyClient = true) {
  if (b.status !== "booked") throw new HTTPException(409, { message: "Only upcoming bookings can be cancelled" });
  const updated = await setStatus(env, repo, b, "cancelled", by);
  const [salon, groomer, client, dog] = await Promise.all([loadSalon(repo), repo.groomers.get(b.groomerId), repo.clients.get(b.clientId), repo.dogs.get(b.dogId)]);
  const service = packageOf(salon, b.packageId).name;
  if (notifyClient && client && dog)
    await notify(env, repo, { channel: "sms", to: client.mobile, body: `${dog.name}'s groom on ${formatDate(b.date)} ${formatTime(b.startMin)} is cancelled. Call ${tenant.phone.display} to rebook.`, kind: "cancellation", bookingId: b.id });
  const vars = slotPostVars(b.date, b.startMin, groomer?.name ?? "one of our groomers", service.toLowerCase(), `${baseUrl(env)}/book?date=${b.date}&time=${b.startMin}`);
  const freedSlot = { date: b.date, startMin: b.startMin, groomer: groomer?.name, service };
  const facebookDraft = { template: "last_minute_slot" as const, caption: postTemplates.find((t) => t.id === "last_minute_slot")!.build(vars) };
  return { booking: updated, freedSlot, facebookDraft };
}

/** Reassign a set of bookings off a groomer. `apply=false` previews. */
export async function reassign(repo: Repository, bookingIds: string[], fromGroomerId: string, toGroomerId: string | null, apply: boolean) {
  const all = await Promise.all(bookingIds.map((id) => repo.bookings.get(id)));
  const targets = all.filter((b): b is Booking => !!b && b.groomerId === fromGroomerId && b.status === "booked");
  if (!targets.length) return { rows: [], applied: 0 };
  const dates = targets.map((b) => b.date).sort();
  const ctx = await loadCtx(repo, dates[0], dates[dates.length - 1]);
  const rows = planReassignment(ctx, targets, fromGroomerId, toGroomerId, (b) => requiredSkills(ctx.salon, b.packageId, factorsOf(b)));
  let applied = 0;
  if (apply) {
    for (const r of rows) {
      if (!r.toGroomerId) continue;
      try {
        await repo.bookings.update(r.bookingId, { groomerId: r.toGroomerId, updatedAt: new Date().toISOString() });
        applied++;
      } catch (e) {
        if (!(e instanceof SlotTaken)) throw e;
        r.toGroomerId = null;
        r.clash = "Somebody else has just been booked in then. Try again.";
      }
    }
  }
  return { rows, applied };
}

/** Move a booking (owner/staff). Re-validates against the target groomer. */
export async function moveBooking(repo: Repository, b: Booking, to: { date: string; startMin: number; groomerId?: string }) {
  const groomerId = to.groomerId ?? b.groomerId;
  const total = b.endMin - b.startMin;
  const ctx = await loadCtx(repo, to.date, to.date);
  const g = ctx.groomers.find((x) => x.id === groomerId);
  if (!g) throw new HTTPException(400, { message: "Unknown groomer" });
  if (!hasSkills(g, requiredSkills(ctx.salon, b.packageId, factorsOf(b)))) throw new HTTPException(409, { message: `${g.name} doesn't have the skills for this dog` });
  const free = groomerFree(ctx, g, to.date, to.startMin, total, [b.id]);
  if (!free.ok) throw new HTTPException(409, { message: free.reason });
  return repo.bookings.update(b.id, {
    date: to.date,
    startMin: to.startMin,
    readyMin: to.startMin + (b.readyMin - b.startMin),
    endMin: to.startMin + total,
    groomerId,
    rescheduledFrom: { date: b.date, startMin: b.startMin },
    updatedAt: new Date().toISOString(),
  });
}

// --- Owner tools: deposits, final payment, no-shows ---

const live = (b: Booking) => b.status !== "cancelled" && b.status !== "no_show";

/** Record (or clear, with method null) a deposit taken in the salon or by phone. */
export async function recordDeposit(repo: Repository, b: Booking, method: PaymentMethod | null): Promise<Booking> {
  const payment = { ...b.payment, depositMethod: method ?? undefined, depositAt: method ? new Date().toISOString() : undefined };
  return repo.bookings.update(b.id, { depositPaid: !!method, payment, updatedAt: new Date().toISOString() });
}

/** Finish a visit: the final price and how it was paid. Marks the dog collected. */
export async function completeBooking(env: Env, repo: Repository, b: Booking, input: { finalTotal: number; method: PaymentMethod }, by?: string): Promise<Booking> {
  if (!live(b)) throw new HTTPException(409, { message: "This booking was cancelled or missed" });
  if (!Number.isInteger(input.finalTotal) || input.finalTotal < 0 || input.finalTotal > 100000) throw new HTTPException(400, { message: "Enter the final price" });
  const at = new Date().toISOString();
  const payment = { ...b.payment, finalTotal: input.finalTotal, method: input.method, paidAt: at };
  if (b.status === "collected") return repo.bookings.update(b.id, { payment, updatedAt: at });
  return setStatus(env, repo, b, "collected", by, { silent: true, extra: { payment } });
}

/** No-show: frees nothing (the time has passed) but keeps the deposit if one was paid. */
export async function markNoShow(env: Env, repo: Repository, b: Booking, by?: string): Promise<Booking> {
  if (b.status !== "booked" && b.status !== "checked_in") throw new HTTPException(409, { message: "Only a booking that hasn't started can be a no-show" });
  const keep = termsOf(b).keepDeposit && b.depositPaid;
  return setStatus(env, repo, b, "no_show", by, { silent: true, extra: { payment: { ...b.payment, depositKept: keep } } });
}

// --- Clients managing their own bookings ---

/** Hours from now until the booking starts. */
export function hoursUntil(b: Pick<Booking, "date" | "startMin">, now = new Date()): number {
  return (salonInstant(b.date, b.startMin).getTime() - now.getTime()) / 3_600_000;
}

export async function clientCancel(env: Env, repo: Repository, b: Booking, actor: Actor) {
  if (b.status !== "booked") throw new HTTPException(409, { message: "This booking can't be cancelled online. Please call us." });
  const terms = termsOf(b);
  const late = hoursUntil(b) < terms.cancellationHours;
  const keep = late && b.depositPaid && terms.keepDeposit;
  const res = await cancelBooking(env, repo, b, actor.userId, false);
  const booking = await repo.bookings.update(b.id, { payment: { ...b.payment, depositKept: keep } });
  const dog = await repo.dogs.get(b.dogId);
  await notify(env, repo, {
    channel: "sms",
    to: tenant.phone.smsNumber ?? tenant.phone.e164,
    body: `${dog?.name ?? "A dog"} cancelled online: ${formatDate(b.date)} ${formatTime(b.startMin)} (${b.reference})${late ? `, less than ${terms.cancellationHours} hours' notice` : ""}.`,
    kind: "cancellation",
    bookingId: b.id,
  });
  return { booking, late, depositKept: keep, facebookDraft: res.facebookDraft };
}

/** A client moves their own booking: same rules as booking online, plus the notice period. */
export async function clientMove(env: Env, repo: Repository, b: Booking, to: { date: string; startMin: number }) {
  if (b.status !== "booked") throw new HTTPException(409, { message: "This booking can't be changed online. Please call us." });
  if (b.seriesId) throw new HTTPException(409, { message: "Visits in a yearly plan are changed by the salon. Please call us." });
  const notice = termsOf(b).cancellationHours;
  if (hoursUntil(b) < notice) throw new HTTPException(409, { message: `Changes need ${notice} hours' notice. Please call us.` });
  const today = salonNow().date;
  if (to.date < today || to.date > addDays(today, tenant.booking.clientHorizonDays)) throw new HTTPException(400, { message: `Pick a date in the next ${tenant.booking.clientHorizonDays / 7} weeks` });
  const total = b.endMin - b.startMin;
  const ctx = await loadCtx(repo, to.date, to.date);
  const same = ctx.groomers.find((g) => g.id === b.groomerId);
  const done = async (moved: Booking) => {
    const [dog, client] = await Promise.all([repo.dogs.get(b.dogId), repo.clients.get(b.clientId)]);
    const when = `${formatDate(moved.date)} at ${formatTime(moved.startMin)}`;
    if (client) await notify(env, repo, { channel: "sms", to: client.mobile, body: `${dog?.name ?? "Your dog"}'s groom is now ${when}. Ref ${b.reference}. Doggywood`, kind: "booking_confirmation", bookingId: b.id });
    await notify(env, repo, { channel: "sms", to: tenant.phone.smsNumber ?? tenant.phone.e164, body: `${dog?.name ?? "A dog"} moved online: ${formatDate(b.date)} ${formatTime(b.startMin)} to ${when} (${b.reference}).`, kind: "booking_confirmation", bookingId: b.id });
    return moved;
  };
  if (same && groomerFree(ctx, same, to.date, to.startMin, total, [b.id]).ok) return done(await moveBooking(repo, b, to));
  const f = factorsOf(b);
  const other = firstAvailableGroomer({ ...ctx, bookings: ctx.bookings.filter((x) => x.id !== b.id) }, to.date, to.startMin, total, requiredSkills(ctx.salon, b.packageId, f), preferredSkills(f));
  if (!other) throw new HTTPException(409, { message: `${formatTime(to.startMin)} on ${formatDate(to.date)} isn't free. Please pick another time.` });
  return done(await moveBooking(repo, b, { ...to, groomerId: other.id }));
}
