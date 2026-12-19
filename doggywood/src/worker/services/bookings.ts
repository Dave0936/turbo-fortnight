import { HTTPException } from "hono/http-exception";
import { addDays, formatDate, formatTime, salonNow } from "../../shared/calendar";
import { firstAvailableGroomer, groomerFree, hasSkills, planDuration, preferredSkills, priceFor, requiredSkills, type Ctx, type DogFactors } from "../../shared/scheduling";
import { planReassignment } from "../../shared/series";
import { nextStatus, postTemplates, slotPostVars, statusLabels, statusMessage } from "../../shared/status";
import { getPackage, tenant } from "../../shared/tenant";
import type { Actor, Booking, Client, Dog, GroomStatus, Intake, SizeTier } from "../../shared/types";
import { baseUrl, type Env } from "../env";
import type { Repository } from "../repo/types";
import { notify } from "./notify";

const REF = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const randomRef = () => "DW-" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => REF[b % REF.length]).join("");
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, "0")).join("");

export async function loadCtx(repo: Repository, from: string, to: string): Promise<Ctx> {
  const [groomers, leave, closed, bookings] = await Promise.all([repo.groomers.list(), repo.leave.list(), repo.closedDates.list(), repo.bookings.between(from, to)]);
  return { groomers, leave, closed, bookings };
}

export const factorsOf = (b: Pick<Booking, "sizeAtBooking" | "intake">): DogFactors => ({ size: b.sizeAtBooking, temperament: b.intake.temperament, coat: b.intake.coat });

export interface CreateBookingInput {
  packageId: string;
  addOnIds?: string[];
  date: string;
  startMin: number;
  groomerId?: string | null; // null/undefined = first available
  note?: string;
  owner: { firstName: string; lastName: string; mobile: string; email?: string };
  dog: { id?: string; name: string; breed: string; size: SizeTier; weightKg?: number; photoUrl?: string };
  intake: Intake;
}

export async function createBooking(env: Env, repo: Repository, actor: Actor | null, input: CreateBookingInput): Promise<{ booking: Booking; dog: Dog; client: Client }> {
  getPackage(input.packageId); // validates
  if (!input.intake.policyAccepted && (tenant.policy.depositEnabled || tenant.policy.noShowPolicyEnabled))
    throw new HTTPException(400, { message: "Please agree to the deposit and cancellation policy" });
  if (!/^\+?[0-9 ]{10,15}$/.test(input.owner.mobile)) throw new HTTPException(400, { message: "Please enter a valid UK mobile number" });
  const staffBooking = actor && actor.role !== "client";
  const today = salonNow().date;
  if (!staffBooking && input.date > addDays(today, tenant.booking.clientHorizonDays))
    throw new HTTPException(400, { message: `Online booking is open up to ${tenant.booking.clientHorizonDays / 7} weeks ahead. Call us for later dates.` });

  // Client: the signed-in client, an existing client matched by mobile, or a new guest profile.
  const mobile = normaliseMobile(input.owner.mobile);
  let client = actor?.clientId ? await repo.clients.get(actor.clientId) : (await repo.clients.list({ mobile }))[0] ?? null;
  const now = new Date().toISOString();
  if (!client) {
    client = await repo.clients.insert({ id: crypto.randomUUID(), firstName: input.owner.firstName.trim(), lastName: input.owner.lastName.trim(), mobile, email: input.owner.email, createdAt: now });
  }

  let dog = input.dog.id ? await repo.dogs.get(input.dog.id) : (await repo.dogs.list({ clientId: client.id })).find((d) => d.name.toLowerCase() === input.dog.name.trim().toLowerCase()) ?? null;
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

  const f: DogFactors = { size: input.dog.size, temperament: input.intake.temperament, coat: input.intake.coat };
  const plan = planDuration(input.packageId, f, input.addOnIds);
  const ctx = await loadCtx(repo, input.date, input.date);
  const req = requiredSkills(input.packageId, f);
  let groomerId: string;
  if (input.groomerId) {
    const g = ctx.groomers.find((x) => x.id === input.groomerId);
    if (!g) throw new HTTPException(400, { message: "Unknown groomer" });
    if (!hasSkills(g, req)) throw new HTTPException(409, { message: `${g.name} isn't set up for this groom. Choose "Any" and we'll match the right groomer.` });
    const free = groomerFree(ctx, g, input.date, input.startMin, plan.totalMin);
    if (!free.ok) throw new HTTPException(409, { message: `${free.reason}. Please pick another time.` });
    groomerId = g.id;
  } else {
    const g = firstAvailableGroomer(ctx, input.date, input.startMin, plan.totalMin, req, preferredSkills(f));
    if (!g) throw new HTTPException(409, { message: `Sorry, ${formatTime(input.startMin)} on ${formatDate(input.date)} has just gone. Please pick another time.` });
    groomerId = g.id;
  }

  const booking: Booking = {
    id: crypto.randomUUID(),
    reference: randomRef(),
    accessToken: randomToken(),
    clientId: client.id,
    dogId: dog.id,
    groomerId,
    packageId: input.packageId,
    addOnIds: input.addOnIds ?? [],
    date: input.date,
    startMin: input.startMin,
    readyMin: input.startMin + plan.groomMin,
    endMin: input.startMin + plan.totalMin,
    status: "booked",
    source: staffBooking ? "owner" : "client",
    intake: input.intake,
    sizeAtBooking: input.dog.size,
    price: priceFor(input.packageId, f, input.addOnIds),
    depositPaid: false, // set true by the payment webhook once a provider is connected
    consultationRequired: input.intake.coat === "matted",
    note: input.note,
    statusHistory: [{ status: "booked", at: now, by: actor?.userId }],
    createdAt: now,
    updatedAt: now,
  };
  await repo.bookings.insert(booking);
  const groomer = ctx.groomers.find((g) => g.id === groomerId)!;
  const link = `${baseUrl(env)}/status/${booking.id}?t=${booking.accessToken}`;
  const body = `You're booked! ${dog.name}: ${getPackage(booking.packageId).name} with ${groomer.name}, ${formatDate(booking.date)} ${formatTime(booking.startMin)}. Ready about ${formatTime(booking.readyMin)}. Doggywood, Unit 4a Craigshill Mall. Track: ${link}`;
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

export async function setStatus(env: Env, repo: Repository, b: Booking, status: GroomStatus, by?: string): Promise<Booking> {
  const at = new Date().toISOString();
  const updated = await repo.bookings.update(b.id, { status, statusHistory: [...b.statusHistory, { status, at, by }], updatedAt: at });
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
  const [groomer, client, dog] = await Promise.all([repo.groomers.get(b.groomerId), repo.clients.get(b.clientId), repo.dogs.get(b.dogId)]);
  if (notifyClient && client && dog)
    await notify(env, repo, { channel: "sms", to: client.mobile, body: `${dog.name}'s groom on ${formatDate(b.date)} ${formatTime(b.startMin)} is cancelled. Call ${tenant.phone.display} to rebook.`, kind: "cancellation", bookingId: b.id });
  const vars = slotPostVars(b.date, b.startMin, groomer?.name ?? "one of our groomers", getPackage(b.packageId).name.toLowerCase(), `${baseUrl(env)}/book?date=${b.date}&time=${b.startMin}`);
  const freedSlot = { date: b.date, startMin: b.startMin, groomer: groomer?.name, service: getPackage(b.packageId).name };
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
  const rows = planReassignment(ctx, targets, fromGroomerId, toGroomerId, (b) => requiredSkills(b.packageId, factorsOf(b)));
  let applied = 0;
  if (apply) {
    for (const r of rows) {
      if (!r.toGroomerId) continue;
      await repo.bookings.update(r.bookingId, { groomerId: r.toGroomerId, updatedAt: new Date().toISOString() });
      applied++;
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
  if (!hasSkills(g, requiredSkills(b.packageId, factorsOf(b)))) throw new HTTPException(409, { message: `${g.name} doesn't have the skills for this dog` });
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
