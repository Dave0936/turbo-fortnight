// Owner tools for running the salon from the admin alone, plus clients
// managing their own bookings, and admin-only mode.
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/worker/index";
import { freshEnv, withQueryCap } from "./helpers/env";
import { addDays, salonNow } from "../src/shared/calendar";
import { formatPhone } from "../src/shared/format";

let baseEnv = freshEnv();
const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;

async function call(path: string, init: RequestInit & { persona?: string; json?: unknown; env?: Record<string, string> } = {}) {
  const headers = new Headers(init.headers);
  if (init.persona) headers.set("x-demo-persona", init.persona);
  if (init.json !== undefined) headers.set("content-type", "application/json");
  const env = { ...baseEnv, ...init.env };
  const res = await withQueryCap(env, () => app.request(path, { ...init, headers, body: init.json !== undefined ? JSON.stringify(init.json) : init.body }, env, ctx));
  const text = await res.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, body };
}

/** A free weekday slot from the availability API, at least `minDays` out. */
async function freeSlot(minDays = 0, packageId = "nail_paw") {
  const from = addDays(salonNow().date, minDays);
  const av = await call(`/api/availability?packageId=${packageId}&size=small&from=${from}&days=21`);
  for (const d of av.body.days.filter((x: any) => x.available)) {
    const r = await call(`/api/availability?packageId=${packageId}&size=small&from=${from}&days=21&date=${d.date}`);
    const s = r.body.slots.find((x: any) => x.available);
    if (s) return { date: d.date as string, startMin: s.startMin as number };
  }
  throw new Error("no free slot");
}

const intake = { coat: "good", temperament: [], socialPhotoConsent: false, policyAccepted: false };

beforeEach(() => {
  baseEnv = freshEnv();
});

describe("owner tools", () => {
  it("adds a client and dog, books them by phone, records deposit and payment", async () => {
    const cl = await call("/api/admin/clients", { method: "POST", persona: "owner", json: { firstName: "Jean", lastName: "Grey", mobile: "07700 900555", notes: "Prefers mornings" } });
    expect(cl.status).toBe(201);
    expect(cl.body.client.mobile).toBe("+447700900555");
    const dup = await call("/api/admin/clients", { method: "POST", persona: "owner", json: { firstName: "Other", mobile: "07700900555" } });
    expect(dup.status).toBe(409);
    const dog = await call(`/api/admin/clients/${cl.body.client.id}/dogs`, { method: "POST", persona: "owner", json: { name: "Pip", breed: "Border Terrier", size: "small", temperament: ["nervous", "bogus"] } });
    expect(dog.status).toBe(201);
    expect(dog.body.dog.temperament).toEqual(["nervous"]);

    const slot = await freeSlot(1);
    // Staff bookings don't need the online policy tick-box, and can be silent.
    const bk = await call("/api/admin/bookings", { method: "POST", persona: "owner", json: { packageId: "nail_paw", ...slot, clientId: cl.body.client.id, owner: { firstName: "", lastName: "", mobile: "" }, dog: { id: dog.body.dog.id, name: "Pip", breed: "Border Terrier", size: "small" }, intake, silent: true } });
    expect(bk.status).toBe(201);
    expect(bk.body.booking.source).toBe("owner");
    const id = bk.body.booking.id;

    expect((await call(`/api/admin/bookings/${id}/deposit`, { method: "POST", persona: "owner", json: { method: "cash" } })).body.booking).toMatchObject({ depositPaid: true, payment: { depositMethod: "cash" } });
    expect((await call(`/api/admin/bookings/${id}/deposit`, { method: "POST", persona: "owner", json: { method: "cheque" } })).status).toBe(400);
    const done = await call(`/api/admin/bookings/${id}/complete`, { method: "POST", persona: "owner", json: { finalTotal: 1250, method: "card" } });
    expect(done.body.booking).toMatchObject({ status: "collected", payment: { finalTotal: 1250, method: "card", depositMethod: "cash" } });

    const detail = await call(`/api/admin/clients/${cl.body.client.id}`, { persona: "owner" });
    expect(detail.body.dogs).toHaveLength(1);
    expect(detail.body.bookings[0].id).toBe(id);
    expect((await call("/api/admin/clients", { persona: "owner" })).body.clients.find((x: any) => x.id === cl.body.client.id)).toMatchObject({ visits: 1 });
    expect((await call("/api/admin/clients", { persona: "staff" })).status).toBe(403);
  });

  it("removes a dog: hidden from lists, upcoming bookings cancelled quietly, history kept", async () => {
    const cl = await call("/api/admin/clients", { method: "POST", persona: "owner", json: { firstName: "Ray", lastName: "Moss", mobile: "07700 900612" } });
    const mk = (name: string) => call(`/api/admin/clients/${cl.body.client.id}/dogs`, { method: "POST", persona: "owner", json: { name, breed: "Whippet", size: "medium" } });
    const keep = (await mk("Kipper")).body.dog;
    const gone = (await mk("Moss")).body.dog;
    const slot = await freeSlot(2);
    const bk = await call("/api/admin/bookings", { method: "POST", persona: "owner", json: { packageId: "nail_paw", ...slot, clientId: cl.body.client.id, owner: { firstName: "", lastName: "", mobile: "" }, dog: { id: gone.id, name: "Moss", breed: "Whippet", size: "medium" }, intake, silent: true } });
    expect(bk.status).toBe(201);
    const before = (await call("/api/admin/outbox", { persona: "owner" })).body.outbox.length;

    expect((await call(`/api/admin/dogs/${gone.id}`, { method: "DELETE", persona: "staff" })).status).toBe(403);
    const r = await call(`/api/admin/dogs/${gone.id}`, { method: "DELETE", persona: "owner" });
    expect(r.body).toMatchObject({ removed: gone.id, cancelledBookings: 1 });
    expect((await call(`/api/admin/dogs/${gone.id}`, { method: "DELETE", persona: "owner" })).status).toBe(404);

    const detail = await call(`/api/admin/clients/${cl.body.client.id}`, { persona: "owner" });
    expect(detail.body.dogs.map((d: any) => d.id)).toEqual([keep.id]);
    expect(detail.body.bookings.find((b: any) => b.id === bk.body.booking.id)).toMatchObject({ status: "cancelled", dogName: "Moss" });
    expect((await call("/api/admin/clients", { persona: "owner" })).body.clients.find((x: any) => x.id === cl.body.client.id).dogs.map((d: any) => d.name)).toEqual(["Kipper"]);
    expect((await call("/api/admin/dogs", { persona: "owner" })).body.dogs.some((d: any) => d.id === gone.id)).toBe(false);
    expect((await call("/api/admin/outbox", { persona: "owner" })).body.outbox.length).toBe(before);
    const again = await call("/api/admin/bookings", { method: "POST", persona: "owner", json: { packageId: "nail_paw", ...slot, clientId: cl.body.client.id, owner: { firstName: "", lastName: "", mobile: "" }, dog: { id: gone.id, name: "Moss", breed: "Whippet", size: "medium" }, intake, silent: true } });
    expect(again.status).toBe(404);
  });

  it("rejects a bad email and warns when a closed day already has bookings", async () => {
    expect((await call("/api/me", { method: "PATCH", persona: "client", json: { email: "not-an-email" } })).status).toBe(400);
    expect((await call("/api/me", { method: "PATCH", persona: "client", json: { email: "sarah@example.com" } })).status).toBe(200);
    const cl = await call("/api/admin/clients", { method: "POST", persona: "owner", json: { firstName: "Em", mobile: "07700 900613", email: "em@" } });
    expect(cl.status).toBe(400);
    const b = (await call("/api/admin/bookings", { persona: "owner" })).body.bookings.find((x: any) => x.status === "booked" && x.date > salonNow().date);
    const r = await call("/api/admin/closed-dates", { method: "POST", persona: "owner", json: { date: b.date, reason: "Training" } });
    expect(r.status).toBe(201);
    expect(r.body.affectedBookings).toBeGreaterThan(0);
  });

  it("exports takings for the accounts, owner only", async () => {
    const cal = await call("/api/admin/bookings", { persona: "owner" });
    const b = cal.body.bookings.find((x: any) => x.status === "booked");
    await call(`/api/admin/bookings/${b.id}/deposit`, { method: "POST", persona: "owner", json: { method: "cash" } });
    const today = salonNow().date;
    const sum = await call(`/api/admin/accounts?from=${today}&to=${today}`, { persona: "owner" });
    expect(sum.body.deposits).toBeGreaterThan(0);
    const csv = await call(`/api/admin/accounts.csv?from=${today}&to=${today}&format=xero&method=cash`, { persona: "owner" });
    expect(csv.status).toBe(200);
    expect(csv.body).toContain("*Date,*Amount");
    expect(csv.body).toContain(b.reference);
    expect((await call(`/api/admin/accounts?from=${today}&to=${today}`, { persona: "staff" })).status).toBe(403);
    expect((await call("/api/admin/accounts?from=bad&to=x", { persona: "owner" })).status).toBe(400);
  });

  it("marks a no-show, keeps a paid deposit, and undoes it", async () => {
    const cal = await call("/api/admin/bookings", { persona: "owner" });
    const b = cal.body.bookings.find((x: any) => x.status === "booked");
    await call(`/api/admin/bookings/${b.id}/deposit`, { method: "POST", persona: "owner", json: { method: "card" } });
    const ns = await call(`/api/staff/bookings/${b.id}/no-show`, { method: "POST", persona: "staff" });
    expect(ns.body.booking).toMatchObject({ status: "no_show", payment: { depositKept: true } });
    const undo = await call(`/api/staff/bookings/${b.id}/undo`, { method: "POST", persona: "staff" });
    expect(undo.body.booking).toMatchObject({ status: "booked", payment: { depositKept: false } });
  });

  it("undo steps back one stage without texting the owner", async () => {
    const cal = await call("/api/admin/bookings", { persona: "owner" });
    const b = cal.body.bookings.find((x: any) => x.status === "booked");
    await call(`/api/staff/bookings/${b.id}/advance`, { method: "POST", persona: "staff" });
    const before = (await call("/api/admin/outbox", { persona: "owner" })).body.outbox.length;
    const undo = await call(`/api/staff/bookings/${b.id}/undo`, { method: "POST", persona: "staff" });
    expect(undo.body.booking.status).toBe("booked");
    expect((await call("/api/admin/outbox", { persona: "owner" })).body.outbox.length).toBe(before);
    expect((await call(`/api/staff/bookings/${b.id}/undo`, { method: "POST", persona: "staff" })).status).toBe(409);
  });

  it("downloads a backup of everything", async () => {
    const r = await call("/api/admin/backup", { persona: "owner" });
    expect(r.status).toBe(200);
    expect(r.body.clients.length).toBeGreaterThan(0);
    expect(r.body.bookings.length).toBeGreaterThan(0);
    expect((await call("/api/admin/backup", { persona: "client" })).status).toBe(403);
  });

  it("admin-only mode refuses online booking but staff can still book", async () => {
    const env = { CLIENT_PORTAL: "off" };
    expect((await call("/api/tenant", { env })).body.clientPortal).toBe(false);
    expect((await call("/api/tenant")).body.clientPortal).toBe(true);
    const slot = await freeSlot(1);
    const body = { packageId: "nail_paw", ...slot, owner: { firstName: "Al", lastName: "B", mobile: "07700 900777" }, dog: { name: "Rex", breed: "Pug", size: "small" }, intake: { ...intake, policyAccepted: true } };
    expect((await call("/api/bookings", { method: "POST", json: body, env })).status).toBe(403);
    expect((await call("/api/admin/bookings", { method: "POST", persona: "owner", json: body, env })).status).toBe(201);
  });
});

describe("clients managing their own bookings", () => {
  it("lists, moves and cancels their own bookings and edits their details", async () => {
    const mine = await call("/api/me/bookings", { persona: "client" });
    expect(mine.status).toBe(200);
    expect(mine.body.upcoming.length).toBeGreaterThan(0);
    // Yearly-plan visits are changed by the salon, not online.
    const planned = mine.body.upcoming.find((b: any) => b.seriesId);
    expect(planned.canChange).toBe(false);
    expect((await call(`/api/me/bookings/${planned.id}/move`, { method: "POST", persona: "client", json: { date: planned.date, startMin: planned.startMin } })).status).toBe(409);

    // A fresh one-off booking, a few days out, that she can move and cancel.
    const slot = await freeSlot(4);
    const bk = await call("/api/bookings", { method: "POST", persona: "client", json: { packageId: "nail_paw", ...slot, owner: { firstName: "Sarah", lastName: "Brown", mobile: "07700 900100" }, dog: { name: "Nova", breed: "Whippet", size: "small" }, intake: { ...intake, policyAccepted: true } } });
    expect(bk.status).toBe(201);
    const id = bk.body.booking.id;
    const to = await freeSlot(6);
    const sent = (await call("/api/admin/outbox", { persona: "owner" })).body.outbox.length;
    const mv = await call(`/api/me/bookings/${id}/move`, { method: "POST", persona: "client", json: to });
    expect(mv.status).toBe(200);
    // The client and the salon both get a text with the new time.
    expect((await call("/api/admin/outbox", { persona: "owner" })).body.outbox.length).toBe(sent + 2);
    expect(mv.body.booking).toMatchObject({ date: to.date, startMin: to.startMin });
    const cancel = await call(`/api/me/bookings/${id}/cancel`, { method: "POST", persona: "client" });
    expect(cancel.body).toMatchObject({ late: false, depositKept: false, booking: { status: "cancelled" } });

    // Someone else's booking is invisible.
    const other = (await call("/api/admin/bookings", { persona: "owner" })).body.bookings.find((b: any) => b.clientId !== "cl_001");
    expect((await call(`/api/me/bookings/${other.id}/cancel`, { method: "POST", persona: "client" })).status).toBe(404);

    const me = await call("/api/me", { method: "PATCH", persona: "client", json: { email: "sarah@new.test", mobile: "07700 900998" } });
    expect(me.status, JSON.stringify(me.body)).toBe(200);
    expect(me.body.client).toMatchObject({ email: "sarah@new.test", mobile: "+447700900998" });
    const dog = await call("/api/me/dogs", { method: "POST", persona: "client", json: { name: "Bramble", breed: "Beagle", size: "medium" } });
    expect(dog.status).toBe(201);
    expect((await call("/api/me/dogs", { persona: "client" })).body.dogs.map((d: any) => d.name)).toContain("Bramble");
  });
});

describe("formatPhone", () => {
  it("formats UK numbers", () => {
    expect(formatPhone("+447700900100")).toBe("07700 900100");
    expect(formatPhone("+441506238370")).toBe("01506 238370");
    expect(formatPhone("+33123456789")).toBe("+33123456789");
  });
});
