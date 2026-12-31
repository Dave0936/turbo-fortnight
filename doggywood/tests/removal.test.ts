// Removing a client: nothing that says who they were is left, and the takings still add up.
import { beforeEach, describe, expect, it } from "vitest";
import { addDays, salonNow } from "../src/shared/calendar";
import { app } from "../src/worker/index";
import { getRepository } from "../src/worker/env";
import { freshEnv, withQueryCap } from "./helpers/env";

let env = freshEnv();
beforeEach(() => void (env = freshEnv()));
const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;
const today = salonNow().date;

async function call(path: string, method = "GET", json?: unknown, persona: string | null = "owner") {
  const headers = new Headers({ "content-type": "application/json", ...(persona ? { "x-demo-persona": persona } : {}) });
  const res = await withQueryCap(env, () => app.request(`/api${path}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) }, env, ctx));
  const text = await res.text();
  return { status: res.status, body: text.startsWith("{") ? JSON.parse(text) : text } as { status: number; body: any };
}
const accounts = async () => (await call(`/admin/accounts?from=${addDays(today, -400)}&to=${addDays(today, 30)}`)).body;

/** A client with a yearly plan and past visits, so there's plenty to erase. */
async function regular() {
  const { clients } = (await call("/admin/clients")).body;
  const { series } = (await call("/admin/series?status=active")).body;
  const inside = new Set((await (await getRepository(env as any)).bookings.list()).filter((b) => ["checked_in", "bathing", "drying_styling", "ready_for_collection"].includes(b.status)).map((b) => b.clientId));
  return clients.find((c: any) => c.visits > 2 && !inside.has(c.id) && series.some((s: any) => s.clientId === c.id));
}

describe("removing a client", () => {
  it("erases who they were everywhere, and keeps the visits and the money", async () => {
    const c = await regular();
    await call(`/admin/clients/${c.id}`, "PATCH", { email: "gone.for.good@example.com", notes: "Side gate sticks" });
    const visit = (await call(`/admin/clients/${c.id}`)).body.bookings.find((b: any) => b.status === "collected");
    await call(`/admin/bookings/${visit.id}/note`, "PATCH", { note: "Lives at the farm" });
    await call("/callback", "POST", { name: `${c.firstName} ${c.lastName}`, mobile: c.mobile.replace("+44", "0"), message: "Ring after six" }, null);
    const plan = (await call("/admin/series?status=active")).body.series.find((s: any) => s.clientId === c.id);
    await call(`/admin/series/${plan.id}/send-schedule`, "POST");
    const [visitsBefore, money] = [(await call("/admin/backup")).body.bookings.length, await accounts()];

    const r = await call(`/admin/clients/${c.id}`, "DELETE");
    expect(r.status).toBe(200);
    expect(r.body.cancelledBookings).toBeGreaterThan(0);
    expect(r.body.endedSeries).toBeGreaterThan(0);

    const backup = (await call("/admin/backup")).body;
    const everything = JSON.stringify([backup, (await (await getRepository(env as any)).outbox.list())]);
    for (const trace of [c.mobile, c.mobile.slice(-9), "gone.for.good", "Side gate", "Lives at the farm", "Ring after six", visit.accessToken]) expect(everything).not.toContain(trace);
    expect(backup.clients.find((x: any) => x.id === c.id)).toMatchObject({ firstName: "Removed", lastName: "client", mobile: "" });
    for (const d of backup.dogs.filter((x: any) => x.clientId === c.id)) expect(d).toMatchObject({ name: "Removed dog", breed: "", socialPhotoConsent: false });
    const theirs = backup.bookings.filter((b: any) => b.clientId === c.id);
    expect(theirs.some((b: any) => b.date >= today && b.status === "booked")).toBe(false);
    expect(theirs.every((b: any) => !b.note && !b.intake.vetNotes && !b.intake.groomerNotes && !b.intake.temperament.length)).toBe(true);
    expect(backup.series.filter((s: any) => s.clientId === c.id && s.status === "active")).toEqual([]);

    expect(backup.bookings).toHaveLength(visitsBefore);
    expect(await accounts()).toMatchObject({ payments: money.payments, deposits: money.deposits });
  });

  it("takes them off every list, and the number is free to use again", async () => {
    const c = await regular();
    await call(`/admin/clients/${c.id}`, "DELETE");
    expect((await call("/admin/clients")).body.clients.some((x: any) => x.id === c.id)).toBe(false);
    expect((await call("/admin/dogs")).body.dogs.some((d: any) => d.clientId === c.id)).toBe(false);
    expect((await call(`/admin/clients/${c.id}`)).status).toBe(404);
    expect((await call(`/admin/clients/${c.id}`, "PATCH", { firstName: "Back" })).status).toBe(404);
    expect((await call(`/admin/clients/${c.id}/dogs`, "POST", { name: "Pip", breed: "Pug", size: "small" })).status).toBe(404);
    expect((await call(`/admin/clients/${c.id}`, "DELETE")).status).toBe(404);
    expect((await call("/admin/clients", "POST", { firstName: "New", mobile: c.mobile })).status).toBe(201);
    // A second one, so two removed clients can sit side by side.
    expect((await call(`/admin/clients/${(await regular()).id}`, "DELETE")).status).toBe(200);
  });

  it("ends their sign-in and the links they were sent", async () => {
    const me = (await call("/me", "GET", undefined, "client")).body.client;
    const repo = await getRepository(env as any);
    for (const b of await repo.bookings.list({ clientId: me.id })) if (["checked_in", "bathing", "drying_styling", "ready_for_collection"].includes(b.status)) await repo.bookings.update(b.id, { status: "collected" });
    const [b] = await repo.bookings.list({ clientId: me.id });
    expect((await call(`/bookings/${b.id}?t=${b.accessToken}`, "GET", undefined, null)).status).toBe(200);
    expect((await call(`/admin/clients/${me.id}`, "DELETE")).status).toBe(200);
    expect((await call("/me", "GET", undefined, "client")).body.actor).toBeNull();
    expect((await call(`/bookings/${b.id}?t=${b.accessToken}`, "GET", undefined, null)).status).toBe(403);
  });

  it("waits until their dog has gone home, and is for the owner only", async () => {
    const c = await regular();
    const repo = await getRepository(env as any);
    const [b] = (await repo.bookings.list({ clientId: c.id })).filter((x) => x.status === "booked");
    await repo.bookings.update(b.id, { status: "bathing" });
    const r = await call(`/admin/clients/${c.id}`, "DELETE");
    expect(r.status).toBe(409);
    expect(r.body.error).toContain("in the salon now");
    for (const persona of ["staff", "client", null]) expect((await call(`/admin/clients/${c.id}`, "DELETE", undefined, persona)).status).toBeGreaterThanOrEqual(401);
    expect((await call(`/admin/clients/${c.id}`)).body.client.mobile).toBe(c.mobile);
  });
});
