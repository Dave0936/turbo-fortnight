// Cloudflare Worker entry: Hono API under /api, the SPA from static assets
// (with LocalBusiness JSON-LD injected into HTML), and a cron for reminders
// and scheduled Facebook posts. No Node-only APIs.

import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { localBusinessJsonLd, pageDescription } from "../shared/seo";
import { BadSetting, startingSettings } from "../shared/settings";
import { tenant } from "../shared/tenant";
import { resolveActor, type AppEnv } from "./auth";
import { baseUrl, getRepository, type Env } from "./env";
import { adminRoutes } from "./routes/admin";
import { publicRoutes } from "./routes/public";
import { SlotTaken } from "./repo/types";
import { staffRoutes } from "./routes/staff";
import { publishDue } from "./services/facebook";
import { sendDueReminders } from "./services/reminders";
import { loadSalon } from "./services/settings";

export const app = new Hono<AppEnv>();

app.use("/api/*", async (c, next) => {
  c.set("repo", await getRepository(c.env));
  await next();
  if (c.req.method !== "GET") c.executionCtx.waitUntil(c.get("repo").flush());
});
app.use("/api/*", resolveActor);
app.use("/api/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
});

app.get("/api/health", (c) => c.json({ ok: true, mode: c.get("repo").mode }));
app.route("/api", publicRoutes);
app.route("/api/staff", staffRoutes);
app.route("/api/admin", adminRoutes);

app.get("/api/media/*", async (c) => {
  if (!c.env.MEDIA) return c.notFound();
  const obj = await c.env.MEDIA.get(c.req.path.replace(/^\/api\/media\//, ""));
  if (!obj) return c.notFound();
  return new Response(obj.body, { headers: { "Content-Type": obj.httpMetadata?.contentType ?? "image/jpeg", "Cache-Control": "private, max-age=3600" } });
});

app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  if (err instanceof SlotTaken) return c.json({ error: err.message }, 409);
  if (err instanceof BadSetting) return c.json({ error: err.message }, 400);
  console.error(err);
  return c.json({ error: "Something went wrong. Please try again, or call the salon." }, 500);
});

// Everything else: static assets / SPA, with SEO data added to HTML.
app.all("*", async (c) => {
  if (!c.env.ASSETS) return c.text("Assets binding missing", 500);
  const res = await c.env.ASSETS.fetch(c.req.raw);
  if (!res.headers.get("content-type")?.includes("text/html")) return res;
  const origin = baseUrl(c.env) || new URL(c.req.url).origin;
  // The page still has to open if the database can't be read.
  const salon = await getRepository(c.env).then(loadSalon).catch(() => startingSettings);
  const ld = JSON.stringify(localBusinessJsonLd({ url: origin, salon, facebookUrl: c.env.FB_PAGE_URL || tenant.facebook.pageUrl })).replace(/</g, "\\u003c");
  const about = pageDescription(salon);
  return new HTMLRewriter()
    .on('meta[name="description"]', { element: (el) => void el.setAttribute("content", about.search) })
    .on('meta[property="og:description"]', { element: (el) => void el.setAttribute("content", about.shared) })
    .on("script#local-business", { element: (el) => void el.setInnerContent(ld, { html: true }) })
    .on('link[rel="canonical"]', { element: (el) => void el.setAttribute("href", origin + new URL(c.req.url).pathname) })
    .transform(res);
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    const repo = await getRepository(env);
    ctx.waitUntil(
      (async () => {
        await sendDueReminders(env, repo);
        await publishDue(env, repo, baseUrl(env));
        await repo.flush();
      })(),
    );
  },
} satisfies ExportedHandler<Env>;
