// End-to-end API checks against the Hono app with the in-memory store.
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/worker/index";
import { addDays, salonNow } from "../src/shared/calendar";
import { freshEnv, testMode, withQueryCap } from "./helpers/env";

let env = freshEnv();
const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;

async function call(path: string, init: RequestInit & { persona?: string; json?: unknown } = {}) {
  const headers = new Headers(init.headers);
  if (init.persona) headers.set("x-demo-persona", init.persona);
  if (init.json !== undefined) headers.set("content-type", "application/json");
  const res = await withQueryCap(env, () => app.request(path, { ...init, headers, body: init.json !== undefined ? JSON.stringify(init.json) : init.body }, env, ctx));
  const text = await res.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, body };
}

beforeEach(() => {
  env = freshEnv();
});

describe("API", () => {
  it("serves tenant config", async () => {
    const r = await call("/api/tenant");
    expect(r.body).toMatchObject({ name: "Doggywood Pet Grooming", companyNumber: "SC494226", dataMode: testMode, facebookConnected: false });
    expect(r.body.phone.display).toBe("01506 238370");
  });

  it("always offers Debbie, the owner, as a groomer and never lets her be deactivated", async () => {
    const av = await call("/api/availability?packageId=full_groom&size=giant&temperament=reactive");
    expect(av.body.groomers.map((g: { name: string }) => g.name)).toContain("Debbie");
    const off = await call("/api/admin/groomers/gr_debbie/deactivate", { method: "POST", persona: "owner" });
    expect(off.status).toBe(409);
    const edit = await call("/api/admin/groomers/gr_debbie", { method: "PATCH", persona: "owner", json: { active: false, isOwner: false } });
    expect(edit.body.groomer).toMatchObject({ active: true, isOwner: true });
  });

  it("gates owner and staff routes by role", async () => {
    expect((await call("/api/admin/analytics")).status).toBe(401);
    expect((await call("/api/admin/analytics", { persona: "client" })).status).toBe(403);
    expect((await call("/api/admin/series/preview", { method: "POST", persona: "staff", json: {} })).status).toBe(403);
    expect((await call("/api/staff/runsheet", { persona: "client" })).status).toBe(403);
    expect((await call("/api/staff/runsheet", { persona: "staff" })).status).toBe(200);
    const a = await call("/api/admin/analytics?range=year", { persona: "owner" });
    expect(a.status).toBe(200);
    expect(a.body.capacity.utilisation).toBeGreaterThan(0);
  });

  it("books a guest, then moves the dog through status updates with SMS", async () => {
    const av = await call("/api/availability?packageId=bath_blowdry&size=small");
    const day = av.body.days.find((d: any) => d.available);
    const slots = (await call(`/api/availability?packageId=bath_blowdry&size=small&coat=matted&temperament=nervous&date=${day.date}`)).body.slots.filter((s: any) => s.available);
    const slot = slots[slots.length - 1];
    const res = await call("/api/bookings", {
      method: "POST",
      json: {
        packageId: "bath_blowdry",
        date: day.date,
        startMin: slot.startMin,
        owner: { firstName: "Test", lastName: "Owner", mobile: "07700 900999" },
        dog: { name: "Pickle", breed: "Dachshund", size: "small" },
        intake: { coat: "matted", temperament: ["nervous"], socialPhotoConsent: false, policyAccepted: true },
      },
    });
    expect(res.status).toBe(201);
    const b = res.body.booking;
    expect(b.consultationRequired).toBe(true);
    expect(b.price.matting).toBeGreaterThan(0);
    // second self-booking for the same dog is refused
    const again = await call("/api/bookings", { method: "POST", json: { packageId: "nail_paw", date: day.date, startMin: 540, owner: { firstName: "Test", lastName: "Owner", mobile: "07700 900999" }, dog: { name: "Pickle", breed: "Dachshund", size: "small" }, intake: { coat: "good", temperament: [], socialPhotoConsent: false, policyAccepted: true } } });
    expect(again.status).toBe(409);
    // guest can read with token, not without
    expect((await call(`/api/bookings/${b.id}`)).status).toBe(403);
    expect((await call(`/api/bookings/${b.id}?t=${b.accessToken}`)).status).toBe(200);
    for (let i = 0; i < 4; i++) expect((await call(`/api/staff/bookings/${b.id}/advance`, { method: "POST", persona: "staff" })).status).toBe(200);
    const status = await call(`/api/bookings/${b.id}?t=${b.accessToken}`);
    expect(status.body.booking.status).toBe("ready_for_collection");
    const outbox = await call("/api/admin/outbox", { persona: "owner" });
    expect(outbox.body.outbox.some((m: any) => m.kind === "ready_for_collection" && m.channel === "sms")).toBe(true);
  });

  it("previews and saves a yearly series, bulk edits the future and cancels the rest", async () => {
    const dogs = (await call("/api/admin/dogs", { persona: "owner" })).body.dogs;
    const bella = dogs.find((d: any) => d.name === "Bella");
    const req = { dogId: bella.id, packageId: "full_groom", groomerId: "gr_kerry", intervalWeeks: 8, weekday: 3, startMin: 600, startDate: addDays(salonNow().date, 6) };
    const p = await call("/api/admin/series/preview", { method: "POST", persona: "owner", json: req });
    expect(p.status).toBe(200);
    expect(p.body.rows.length).toBeGreaterThanOrEqual(6);
    const unresolved = p.body.rows.filter((r: any) => r.status === "unresolved");
    const overrides = Object.fromEntries(unresolved.map((r: any) => [r.occurrence, { date: r.date, startMin: 540 }]));
    const s = await call("/api/admin/series", { method: "POST", persona: "owner", json: { ...req, overrides } });
    if (s.status !== 201) throw new Error(JSON.stringify(s.body));
    const id = s.body.series.id;
    expect(s.body.bookings.every((b: any) => b.seriesId === id)).toBe(true);
    const edit = await call(`/api/admin/series/${id}/future`, { method: "PATCH", persona: "owner", json: { groomerId: "gr_amy", startMin: 570 } });
    expect(edit.status).toBe(200);
    expect(edit.body.updated + edit.body.clashes.length).toBe(s.body.bookings.length);
    const cancel = await call(`/api/admin/series/${id}/cancel-remaining`, { method: "POST", persona: "owner" });
    expect(cancel.body.cancelled).toBe(s.body.bookings.length);
    // clients can't create series
    expect((await call("/api/admin/series", { method: "POST", persona: "client", json: req })).status).toBe(403);
  });

  it("cancelling offers a Facebook draft; photos need consent", async () => {
    const cal = await call(`/api/admin/bookings?from=${addDays(salonNow().date, 1)}&to=${addDays(salonNow().date, 60)}`, { persona: "owner" });
    const b = cal.body.bookings.find((x: any) => x.status === "booked");
    const c = await call(`/api/admin/bookings/${b.id}/cancel`, { method: "POST", persona: "owner", json: {} });
    expect(c.body.facebookDraft.caption).toMatch(/Slot just opened/);
    const dogs = (await call("/api/admin/dogs", { persona: "owner" })).body.dogs;
    const noConsent = dogs.find((d: any) => !d.socialPhotoConsent);
    const blocked = await call("/api/admin/facebook/posts", { method: "POST", persona: "owner", json: { action: "draft", caption: "Hi", dogId: noConsent.id, photoUrl: "/assets/photos/after.jpg" } });
    expect(blocked.status).toBe(403);
    const now = await call("/api/admin/facebook/posts", { method: "POST", persona: "owner", json: { action: "now", caption: "Hello Livingston" } });
    expect(now.status).toBe(201);
    expect(now.body.practice).toBe(true);
    expect(now.body.post.status).toBe("draft");
  });

  it("exports analytics CSV", async () => {
    const r = await app.request("/api/admin/analytics.csv?range=quarter&table=groomers", { headers: { "x-demo-persona": "owner" } }, env, ctx);
    expect(r.headers.get("content-type")).toMatch(/text\/csv/);
    expect(await r.text()).toMatch(/^groomer,appointments,hours/);
  });
});
