// Meta Graph API posting to the Doggywood Facebook Page.
// With FB_PAGE_ID + FB_PAGE_ACCESS_TOKEN set, posts go live; without them
// the composer runs in practice mode: drafts and schedules are kept, and
// "publishing" is refused with a clear message instead of failing silently.

import type { Env } from "../env";
import { facebookConnected } from "../env";
import type { Repository } from "../repo/types";
import type { SocialPost } from "../../shared/types";

const graph = (env: Env) => `https://graph.facebook.com/${env.FB_GRAPH_VERSION ?? "v21.0"}`;

async function loadImage(env: Env, url: string, origin: string): Promise<Blob> {
  if (url.startsWith("r2:") && env.MEDIA) {
    const obj = await env.MEDIA.get(url.slice(3));
    if (!obj) throw new Error("Photo not found in storage");
    return new Blob([await obj.arrayBuffer()], { type: obj.httpMetadata?.contentType ?? "image/jpeg" });
  }
  if (url.startsWith("data:")) {
    const [meta, b64] = url.split(",");
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return new Blob([bin], { type: meta.slice(5).split(";")[0] });
  }
  const res = await fetch(new URL(url, origin));
  if (!res.ok) throw new Error(`Couldn't load photo (${res.status})`);
  return res.blob();
}

/** Publishes now. Returns the Graph post id. */
export async function publishToPage(env: Env, post: SocialPost, origin: string): Promise<string> {
  if (!facebookConnected(env)) throw new Error("Practice mode: set FB_PAGE_ID and FB_PAGE_ACCESS_TOKEN to post to Facebook");
  const photo = post.afterUrl ?? post.beforeUrl;
  let res: Response;
  if (photo) {
    // One photo post (the "after"); before/after pairs are best as a single collage image.
    const form = new FormData();
    form.append("source", await loadImage(env, photo, origin), "groom.jpg");
    form.append("caption", post.caption);
    form.append("access_token", env.FB_PAGE_ACCESS_TOKEN!);
    res = await fetch(`${graph(env)}/${env.FB_PAGE_ID}/photos`, { method: "POST", body: form });
  } else {
    res = await fetch(`${graph(env)}/${env.FB_PAGE_ID}/feed`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ message: post.caption, access_token: env.FB_PAGE_ACCESS_TOKEN! }),
    });
  }
  const json = (await res.json()) as { id?: string; post_id?: string; error?: { message: string } };
  if (!res.ok || json.error) throw new Error(json.error?.message ?? `Facebook error ${res.status}`);
  return json.post_id ?? json.id ?? "unknown";
}

export async function attemptPublish(env: Env, repo: Repository, post: SocialPost, origin: string): Promise<SocialPost> {
  const now = new Date().toISOString();
  try {
    const fbPostId = await publishToPage(env, post, origin);
    return repo.posts.update(post.id, { status: "published", fbPostId, publishedAt: now, error: undefined, attempts: post.attempts + 1, practice: false, updatedAt: now });
  } catch (e) {
    return repo.posts.update(post.id, { status: "failed", error: (e as Error).message, attempts: post.attempts + 1, updatedAt: now });
  }
}

/** Cron: publish scheduled posts that are due (live mode only). */
export async function publishDue(env: Env, repo: Repository, origin: string): Promise<number> {
  if (!facebookConnected(env)) return 0;
  const due = (await repo.posts.list({ status: "scheduled" })).filter((p) => p.scheduledFor && p.scheduledFor <= new Date().toISOString());
  for (const p of due) await attemptPublish(env, repo, p, origin);
  return due.length;
}
