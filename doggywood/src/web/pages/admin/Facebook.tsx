import { useEffect, useState } from "react";
import { formatDate, formatTime } from "../../../shared/calendar";
import { hoursVars, postTemplates } from "../../../shared/status";
import type { PostTemplate, SocialPost } from "../../../shared/types";
import { api, del, post } from "../../api";
import { Icon } from "../../components/Icon";
import { ErrorText, LOGO_BLACK, Notice, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { AdminLayout } from "./AdminLayout";

type FbData = { connected: boolean; templates: { id: PostTemplate; label: string }[]; bookingLink: string; posts: SocialPost[] };
type Photo = { url: string; previewUrl: string } | null;

/** Draft handed over from a cancelled booking (Calendar → "Draft Facebook post"). */
export const FB_DRAFT_KEY = "dw_fb_draft";

/** Phones take photos far bigger than a post needs, so each one is made smaller before it's sent. */
async function smaller(file: File): Promise<File> {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) throw new Error("That photo won't open here. Try a JPEG or PNG.");
  const by = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * by), height: Math.round(img.height * by) });
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  return new File([blob!], "photo.jpg", { type: "image/jpeg" });
}
const preview = (url: string) => (url.startsWith("r2:") ? `/api/media/${url.slice(3)}` : url);

const statusTag: Record<SocialPost["status"], string> = { draft: "dw-tag--outline", scheduled: "dw-tag--pale", published: "dw-tag--ink", failed: "dw-tag--error" };

export function Facebook() {
  const { tenant, salon, toast } = useSession();
  const { data, reload } = useLoad<FbData>("/admin/facebook");
  const dogs = useLoad<{ dogs: any[] }>("/admin/dogs");
  const [template, setTemplate] = useState<PostTemplate>("makeover");
  const [caption, setCaption] = useState("");
  const [dogId, setDogId] = useState("");
  const [photo, setPhoto] = useState<Photo>(null);
  const [when, setWhen] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Pick up a draft from a cancelled booking, once.
  useEffect(() => {
    const raw = sessionStorage.getItem(FB_DRAFT_KEY);
    if (!raw) return;
    sessionStorage.removeItem(FB_DRAFT_KEY);
    const d = JSON.parse(raw) as { template: PostTemplate; caption: string };
    setTemplate(d.template);
    setCaption(d.caption);
  }, []);

  const dog = dogs.data?.dogs.find((d) => d.id === dogId);
  const vars = () => ({ dog: dog?.name ?? "", service: "full groom", link: data?.bookingLink ?? "", ...hoursVars(salon.hours) });
  const applyTemplate = (t: PostTemplate) => {
    setTemplate(t);
    const tpl = postTemplates.find((x) => x.id === t);
    if (tpl) setCaption(tpl.build(vars()));
  };
  useEffect(() => {
    if (data && !caption) applyTemplate("makeover");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const consentBlocked = !!photo && (!dog || !dog.socialPhotoConsent);

  const upload = async (file: File) => {
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", await smaller(file));
      setPhoto(await api<{ url: string; previewUrl: string }>("/admin/facebook/photos", { method: "POST", body: fd }));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const reset = () => { setPhoto(null); setWhen(""); setEditingId(null); applyTemplate(template); };

  const submit = async (action: "draft" | "now" | "schedule") => {
    setBusy(true);
    setError(null);
    try {
      const payload = { template, caption, dogId: dogId || undefined, photoUrl: photo?.url, scheduledFor: action === "schedule" && when ? new Date(when).toISOString() : undefined };
      const res = await post<any>("/admin/facebook/posts", { ...payload, action });
      // Only once the new one is saved, so a refused change can't lose the post.
      if (editingId) await del(`/admin/facebook/posts/${editingId}`);
      toast(res.message ?? (action === "schedule" ? "Scheduled" : action === "now" ? (res.post.status === "published" ? "Posted to Facebook" : `Couldn't post: ${res.post.error}`) : "Draft saved"));
      reset();
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const latestSlot = data?.posts.find((p) => p.template === "last_minute_slot" && p.status === "draft");

  return (
    <AdminLayout title="Facebook posts">
      <div className="fb-status">
        <span className={`dw-tag ${data?.connected ? "dw-tag--ink" : "dw-tag--pale"}`}>{data?.connected ? "Connected" : "Practice mode"}</span>
        <p className="sub1">{data?.connected
          ? "Posts go straight to the Doggywood Facebook page."
          : "Not connected to Facebook yet. You can write, schedule and save drafts; Post now saves a draft until the page token is added."}</p>
      </div>
      <div className="cols">
        <section className="dw-card stack">
          <div className="row wrap" style={{ gap: 8 }}>
            {postTemplates.map((t) => <button key={t.id} className="dw-chip" aria-pressed={template === t.id} onClick={() => applyTemplate(t.id)}>{t.label}</button>)}
          </div>
          <PhotoSquare photo={photo} onFile={upload} onClear={() => setPhoto(null)} />
          <label className="dw-field">Which dog is this?
            <select className="dw-input select" value={dogId} onChange={(e) => setDogId(e.target.value)}>
              <option value="">No dog / no photo</option>
              {dogs.data?.dogs.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.client?.firstName} {d.client?.lastName}{d.socialPhotoConsent ? "" : " (no photo consent)"}</option>)}
            </select>
          </label>
          {dog && (
            <div className={`dw-notice${dog.socialPhotoConsent ? " dw-notice--muted" : ""}`}>
              <Icon name={dog.socialPhotoConsent ? "check" : "info"} />
              <span>{dog.socialPhotoConsent ? `${dog.client?.firstName} has agreed to ${dog.name} appearing on Facebook.` : `${dog.client?.firstName} hasn't agreed to photos of ${dog.name} on Facebook. Remove the photo or ask them first.`}</span>
            </div>
          )}
          {photo && !dog && <Notice>Pick the dog in the photo so we can check the owner's consent.</Notice>}
          <label className="dw-field">Caption
            <textarea className="dw-input dw-textarea" rows={6} value={caption} onChange={(e) => setCaption(e.target.value)} />
          </label>
          <label className="dw-field">Schedule for (optional)
            <input className="dw-input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </label>
          <ErrorText error={error} />
          <div className="row wrap" style={{ gap: 10 }}>
            <button className="dw-btn" disabled={busy || consentBlocked || !caption.trim()} onClick={() => submit("now")}>Post now</button>
            <button className="dw-btn dw-btn--outline" disabled={busy || consentBlocked || !when} onClick={() => submit("schedule")}>Schedule</button>
            <button className="dw-btn dw-btn--outline" disabled={busy || consentBlocked || !caption.trim()} onClick={() => submit("draft")}>Save draft</button>
            {editingId && <button className="link-btn" onClick={reset}>Stop editing</button>}
          </div>
        </section>

        <section className="stack">
          <h2 className="h6">Preview</h2>
          <article className="fb-preview">
            <div className="fb-preview__head">
              <span className="avatar-lg" style={{ width: 40, height: 40, background: "var(--accent)" }}><img src={LOGO_BLACK} alt="" style={{ objectFit: "contain", padding: 4 }} /></span>
              <span className="stack-sm" style={{ gap: 0 }}>{tenant?.name ?? "Doggywood Pet Grooming"}<span className="sub3">{when ? `Scheduled · ${new Date(when).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}` : "Just now"} · 🌍</span></span>
            </div>
            <div className="fb-preview__body">{caption || "Your caption appears here."}</div>
            {photo && <img className="fb-preview__photo" src={photo.previewUrl} alt="" />}
          </article>

          {latestSlot && (
            <div className="dw-card dw-card--ink stack-sm" style={{ background: "var(--ink)", color: "var(--ground)" }}>
              <span className="label" style={{ color: "var(--accent)" }}>Slot just opened</span>
              <p className="sub1" style={{ color: "var(--ground)", whiteSpace: "pre-wrap" }}>{latestSlot.caption}</p>
              <div className="row" style={{ gap: 10 }}>
                <button className="dw-btn dw-btn--accent dw-btn--sm" onClick={async () => { const r = await post<any>(`/admin/facebook/posts/${latestSlot.id}/publish`); toast(r.post.status === "published" ? "Posted" : r.post.practice ? "Practice mode: kept as a draft" : `Failed: ${r.post.error}`); reload(); }}>Post it</button>
                <button className="dw-btn dw-btn--light dw-btn--sm" onClick={() => { setTemplate("last_minute_slot"); setCaption(latestSlot.caption); setPhoto(null); setEditingId(latestSlot.id); }}>Edit</button>
              </div>
            </div>
          )}

          <h2 className="h6">Queue &amp; history</h2>
          <div className="stack-sm" style={{ background: "var(--grey-subtle)", borderRadius: 28, padding: 12 }}>
            {data?.posts.length === 0 && <p className="sub2" style={{ padding: 8 }}>Nothing yet.</p>}
            {data?.posts.map((p) => (
              <div key={p.id} className="dw-post">
                <span className="dw-post__text">
                  {p.caption.split("\n")[0].slice(0, 70)}
                  <span>
                    {p.status === "scheduled" && p.scheduledFor ? `Scheduled ${formatDate(p.scheduledFor.slice(0, 10))} ${new Date(p.scheduledFor).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" })}` : p.status === "published" && p.publishedAt ? `Published ${formatDate(p.publishedAt.slice(0, 10))}` : p.status === "failed" ? `Failed: ${p.error ?? "unknown error"} (${p.attempts} tries)` : `Draft · ${formatDate(p.updatedAt.slice(0, 10))} ${formatTime(new Date(p.updatedAt).getUTCHours() * 60)}`}
                  </span>
                </span>
                <span className="dw-post__actions">
                <span className={`dw-tag dw-tag--mini ${statusTag[p.status]}`}>{p.status[0].toUpperCase() + p.status.slice(1)}</span>
                {p.status === "failed" && <button className="dw-btn dw-btn--sm" onClick={async () => { const r = await post<any>(`/admin/facebook/posts/${p.id}/publish`); toast(r.post.status === "published" ? "Posted" : `Still failing: ${r.post.error}`); reload(); }}>Retry</button>}
                {(p.status === "draft" || p.status === "scheduled") && (
                  <>
                    <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => { setTemplate(p.template); setCaption(p.caption); setDogId(p.dogId ?? ""); setPhoto(p.photoUrl ? { url: p.photoUrl, previewUrl: preview(p.photoUrl) } : null); setEditingId(p.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>
                    <button className="dw-btn dw-btn--outline dw-btn--sm" aria-label="Delete post" onClick={async () => { await del(`/admin/facebook/posts/${p.id}`); reload(); }}>Delete</button>
                  </>
                )}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}

function PhotoSquare({ photo, onFile, onClear }: { photo: Photo; onFile: (f: File) => void; onClear: () => void }) {
  return (
    <div className="square square--photo">
      {photo && <img src={photo.previewUrl} alt="Your photo" />}
      {photo ? (
        <button className="dw-round dw-round--sm" style={{ position: "absolute", right: 10, top: 10 }} aria-label="Remove photo" onClick={onClear}><Icon name="close" /></button>
      ) : (
        <label className="stack-sm" style={{ alignItems: "center" }}>
          <span className="dw-round"><Icon name="plus" /></span>
          <span className="sub2">Add photo</span>
          <input className="sr-only" type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        </label>
      )}
    </div>
  );
}
