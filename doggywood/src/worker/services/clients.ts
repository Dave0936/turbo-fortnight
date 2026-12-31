// Removing a client for good. Who they were is erased. Their past visits stay
// as "Removed client", because the takings and the reports still need them.

import { HTTPException } from "hono/http-exception";
import { salonNow } from "../../shared/calendar";
import { inTheSalon, removedClient, removedDog } from "../../shared/removal";
import type { Booking, Client } from "../../shared/types";
import type { Env } from "../env";
import type { Repository } from "../repo/types";
import { randomToken } from "./bookings";

/** A client who's still on the books. Somebody who's been removed can't be opened, changed or booked. */
export async function clientOr404(repo: Repository, id: string): Promise<Client> {
  const client = await repo.clients.get(id);
  if (!client || client.removedAt) throw new HTTPException(404, { message: client ? "This client has been removed" : "Client not found" });
  return client;
}

/** Photos kept in storage are named r2:… in the record. */
const stored = (urls: (string | undefined)[]) => urls.filter((u): u is string => !!u?.startsWith("r2:")).map((u) => u.slice(3));

export async function removeClient(env: Env, repo: Repository, id: string, by: string) {
  const client = await clientOr404(repo, id);
  const [bookings, dogs, series, outbox, callbacks, posts] = await Promise.all([
    repo.bookings.list({ clientId: id }), repo.dogs.list({ clientId: id }), repo.series.list({ clientId: id }), repo.outbox.list(), repo.callbacks.list(), repo.posts.list(),
  ]);
  const here = bookings.find(inTheSalon);
  if (here) throw new HTTPException(409, { message: `${dogs.find((d) => d.id === here.dogId)?.name ?? "Their dog"} is in the salon now. Finish that visit first, then remove them.` });

  const at = new Date().toISOString();
  const today = salonNow().date;
  const coming = (b: Booking) => b.date >= today && b.status === "booked";
  const visits = new Set(bookings.map((b) => b.id));
  const plans = new Set(series.map((s) => s.id));
  const theirDogs = new Set(dogs.map((d) => d.id));
  const reach = new Set([client.mobile, client.email].filter(Boolean));
  const digits = (n: string) => n.replace(/\D/g, "").slice(-10);
  const theirPosts = posts.filter((p) => p.dogId && theirDogs.has(p.dogId));

  // Their record goes last. If anything stops halfway, they're still on the list and it can be done again.
  await repo.bookings.updateMany(bookings.map((b) => ({
    id: b.id,
    patch: {
      intake: { coat: b.intake.coat, temperament: [], socialPhotoConsent: false, policyAccepted: b.intake.policyAccepted },
      note: undefined,
      movedReason: undefined,
      accessToken: randomToken(), // the links we've texted them stop working
      updatedAt: at,
      ...(coming(b) ? { status: "cancelled" as const, statusHistory: [...b.statusHistory, { status: "cancelled" as const, at, by }] } : {}),
    },
  })));
  await repo.series.updateMany(series.filter((s) => s.status === "active").map((s) => ({ id: s.id, patch: { status: "cancelled" as const } })));
  await repo.outbox.removeMany(outbox.filter((m) => reach.has(m.to) || (m.bookingId && visits.has(m.bookingId)) || (m.seriesId && plans.has(m.seriesId)) || (m.kind === "callback_request" && m.body.replace(/\D/g, "").includes(digits(client.mobile)))).map((m) => m.id));
  await repo.callbacks.removeMany(callbacks.filter((x) => digits(x.mobile) === digits(client.mobile)).map((x) => x.id));
  await repo.posts.removeMany(theirPosts.filter((p) => p.status !== "published").map((p) => p.id));
  await repo.posts.updateMany(theirPosts.filter((p) => p.status === "published").map((p) => ({ id: p.id, patch: { dogId: undefined, photoUrl: undefined, updatedAt: at } })));
  if (env.MEDIA) await Promise.all(stored([...theirPosts.map((p) => p.photoUrl), ...dogs.map((d) => d.photoUrl)]).map((key) => env.MEDIA!.delete(key)));
  await repo.dogs.updateMany(dogs.map((d) => ({ id: d.id, patch: removedDog(at) })));
  await repo.forgetSignIn(id);
  await repo.clients.update(id, removedClient(at));
  return { removed: id, cancelledBookings: bookings.filter(coming).length, endedSeries: series.filter((s) => s.status === "active").length };
}
