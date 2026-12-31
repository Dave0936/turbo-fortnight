// The D1 adapter against the real schema (Node's SQLite), compared with the mock.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { app } from "../src/worker/index";
import { d1Repository, seedD1 } from "../src/worker/repo/d1";
import { memoryRepository } from "../src/worker/repo/memory";
import { REMINDERS_PER_RUN, sendDueReminders } from "../src/worker/services/reminders";
import { salonInstant } from "../src/shared/calendar";
import { D1_QUERY_CAP } from "./helpers/env";
import { fakeD1 } from "./helpers/fake-d1";

const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;
const today = "2026-03-02";

describe("D1 repository", () => {
  it("loads the same demo data as the mock and answers the same lookups", async () => {
    const db = fakeD1();
    await seedD1(db, { today });
    const d1 = d1Repository(db);
    const mem = await memoryRepository(undefined, { fresh: true, today });
    expect(await d1.clients.list()).toEqual(await mem.clients.list());
    expect(await d1.groomers.list({ active: true })).toEqual(await mem.groomers.list({ active: true }));
    const b = (await mem.bookings.list())[0];
    expect(await d1.bookings.byReference(b.reference)).toEqual(b);
    expect(await d1.bookings.list({ clientId: b.clientId })).toEqual(await mem.bookings.list({ clientId: b.clientId }));
    expect(await d1.bookings.between(today, "2026-03-31")).toEqual(await mem.bookings.between(today, "2026-03-31"));
    expect(await d1.dogs.list({ socialPhotoConsent: true })).toEqual(await mem.dogs.list({ socialPhotoConsent: true }));
  });

  it("updates like the mock: whole top-level fields replaced, undefined clears", async () => {
    const db = fakeD1();
    await seedD1(db, { today });
    const repo = d1Repository(db);
    const b = (await repo.bookings.list({ status: "booked" }))[0];
    const u = await repo.bookings.update(b.id, { note: "Gate code 1234", price: { ...b.price, total: 1 }, depositPaid: true });
    expect(u).toMatchObject({ note: "Gate code 1234", depositPaid: true, price: { total: 1 } });
    expect((await repo.bookings.get(b.id))?.price.total).toBe(1);
    const cleared = await repo.bookings.update(b.id, { note: undefined });
    expect("note" in cleared).toBe(false);
    await expect(repo.bookings.update("nope", { note: "x" })).rejects.toThrow("Not found");
  });

  it("writes a batch whole or not at all", async () => {
    const db = fakeD1();
    const repo = d1Repository(db);
    const row = (id: string) => ({ id, name: "A", mobile: "+447700900000", createdAt: "x", handled: false });
    await repo.callbacks.insert(row("cb1"));
    await expect(repo.callbacks.insertMany([row("cb2"), row("cb1")])).rejects.toThrow();
    expect((await repo.callbacks.list()).map((r) => r.id)).toEqual(["cb1"]);
  });

  it("seeds an empty demo database on first use and resets it from Settings", async () => {
    const env = { DATA_MODE: "d1", DEMO_AUTH: "true", DB: fakeD1() };
    const health = await app.request("/api/health", {}, env, ctx);
    expect((await health.json()) as object).toMatchObject({ mode: "d1" });
    const owner = { "x-demo-persona": "owner", "content-type": "application/json" };
    const before: any = await (await app.request("/api/admin/groomers", { headers: owner }, env, ctx)).json();
    expect(before.groomers.length).toBeGreaterThan(0);
    await app.request("/api/admin/groomers/gr_kerry/deactivate", { method: "POST", headers: owner }, env, ctx);
    const reset = await app.request("/api/admin/demo/reset", { method: "POST", headers: owner }, env, ctx);
    expect(reset.status).toBe(200);
    const after: any = await (await app.request("/api/admin/groomers", { headers: owner }, env, ctx)).json();
    expect(after.groomers.find((g: { id: string }) => g.id === "gr_kerry").active).toBe(true);
  });

  it("never seeds, opens or wipes a real salon database", async () => {
    const db = fakeD1();
    const env = { DATA_MODE: "d1", DB: db }; // DEMO_AUTH not set
    const t: any = await (await app.request("/api/tenant", {}, env, ctx)).json();
    expect(t).toMatchObject({ dataMode: "d1", demoAuth: false });
    expect(await d1Repository(db).profiles.list()).toEqual([]);
    const r = await app.request("/api/admin/demo/reset", { method: "POST", headers: { "x-demo-persona": "owner" } }, env, ctx);
    expect(r.status).toBe(401);
  });

  it("sends 48-hour reminders within the query cap, once each", async () => {
    const db = fakeD1();
    await seedD1(db, { today });
    const repo = d1Repository(db);
    const at = salonInstant(today, 8 * 60);
    db.queries = 0;
    const first = await sendDueReminders({}, repo, at);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThanOrEqual(REMINDERS_PER_RUN);
    expect(db.queries).toBeLessThanOrEqual(D1_QUERY_CAP);
    let total = first;
    for (let run = 0; run < 5; run++) total += await sendDueReminders({}, repo, at);
    const sms = await repo.outbox.list({ kind: "reminder_48h" });
    expect(new Set(sms.map((m) => m.bookingId)).size).toBe(sms.length);
    expect(sms.length).toBe(total);
    expect(await sendDueReminders({}, repo, at)).toBe(0);
  });

  it("keeps the live setup locked until its sign-in details are filled in", async () => {
    // [env.live] vars as committed in wrangler.toml, before moving day.
    const env = { DATA_MODE: "d1", CLIENT_PORTAL: "off", PUBLIC_BASE_URL: "https://example.test", ACCESS_TEAM_DOMAIN: "", ACCESS_AUD: "", OWNER_EMAILS: "", DB: fakeD1() };
    const t: any = await (await app.request("/api/tenant", {}, env, ctx)).json();
    expect(t).toMatchObject({ dataMode: "d1", demoAuth: false, staffSignIn: "none", clientPortal: false });
    for (const persona of ["owner", "staff"]) {
      const r = await app.request("/api/staff/runsheet", { headers: { "x-demo-persona": persona } }, env, ctx);
      expect(r.status).toBe(401);
    }
    expect(await d1Repository(env.DB).groomers.list()).toEqual([]);
  });
});

describe("upgrading a database that's already in use", () => {
  it("keeps every booking, gives each Facebook post its one photo, and starts guarding against overlaps", () => {
    const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
    const db = new DatabaseSync(":memory:");
    const run = (f: string) => db.exec(readFileSync(join(__dirname, "../d1/migrations", f), "utf8"));
    const add = (table: string, row: { id: string } & Record<string, unknown>) => db.prepare(`insert into ${table} (id, data) values (?, ?)`).run(row.id, JSON.stringify(row));
    const visit = (id: string, startMin: number) => ({ id, reference: id, date: "2027-01-11", groomerId: "g", startMin, readyMin: startMin + 50, endMin: startMin + 60, status: "booked" });
    run("0001_init.sql");
    // Two that already overlap, from before the guard.
    add("bookings", visit("a", 600));
    add("bookings", visit("b", 630));
    add("social_posts", { id: "pair", status: "draft", beforeUrl: "r2:1", afterUrl: "r2:2" });
    add("social_posts", { id: "one", status: "draft", beforeUrl: "r2:3" });
    add("social_posts", { id: "words", status: "draft" });
    run("0002_settings.sql");
    expect(db.prepare("select count(*) n from bookings").get()).toMatchObject({ n: 2 });
    const posts = (db.prepare("select data from social_posts order by id").all() as { data: string }[]).map((r) => JSON.parse(r.data));
    expect(posts).toEqual([{ id: "one", status: "draft", photoUrl: "r2:3" }, { id: "pair", status: "draft", photoUrl: "r2:2" }, { id: "words", status: "draft" }]);
    expect(() => add("bookings", visit("c", 610))).toThrow("bookings_no_overlap");
    db.prepare("update bookings set data = json_set(data, '$.status', 'collected') where id = 'a'").run();
  });
});
