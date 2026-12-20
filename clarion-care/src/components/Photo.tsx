"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { resizePhoto } from "@/lib/photo";
import { getRepo } from "@/lib/repo";
import { initials } from "@/lib/summary";
import type { CircleMember } from "@/lib/types";

/** Resolves a stored avatar_url to a displayable URL (a signed link with Supabase). */
export function usePhotoUrl(avatarUrl: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (!avatarUrl) return setUrl(null);
    getRepo()
      .photoUrl(avatarUrl)
      .then((u) => live && setUrl(u))
      .catch(() => live && setUrl(null));
    return () => {
      live = false;
    };
  }, [avatarUrl]);
  return url;
}

/** A face when we have one, initials when we don't. Decorative: the name is always written beside it. */
export function PersonAvatar({
  name,
  avatarUrl,
  size = 48,
  carer = false,
  className = "",
  style,
}: {
  name: string;
  avatarUrl?: string | null;
  size?: number;
  carer?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const url = usePhotoUrl(avatarUrl);
  return (
    <span
      className={`cca-av ${carer ? "cca-av--carer" : ""} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4), ...style }}
      aria-hidden="true"
    >
      {url ? <img src={url} alt="" draggable={false} /> : initials(name)}
    </span>
  );
}

/**
 * Avatar with "Add photo" for people allowed to manage the circle. Opens the camera or photo
 * library on a phone; the picture is cropped square and shrunk before upload.
 */
export function PhotoPicker({ member, canEdit, size = 56 }: { member: CircleMember; canEdit: boolean; size?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const has = !!member.avatar_url;

  if (!canEdit) return <PersonAvatar name={member.name} avatarUrl={member.avatar_url} size={size} carer={member.role === "carer_qr"} />;

  return (
    <span className="flex flex-none flex-col items-center gap-1">
      <button
        type="button"
        className="relative rounded-full"
        aria-label={has ? `Change ${member.name}'s photo` : `Add a photo of ${member.name}`}
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <PersonAvatar name={member.name} avatarUrl={member.avatar_url} size={size} carer={member.role === "carer_qr"} style={busy ? { opacity: 0.5 } : undefined} />
        <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-on-brand ring-2 ring-elevated" aria-hidden="true">
          <Icon name={has ? "refresh" : "plus"} size={16} />
        </span>
      </button>
      {has ? (
        <button
          type="button"
          className="min-h-11 px-2 text-[15px] font-semibold text-ink-2 underline"
          aria-label={`Remove photo of ${member.name}`}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await getRepo().removeMemberPhoto(member.id).catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)));
            setBusy(false);
          }}
        >
          Remove photo
        </button>
      ) : (
        <span className="text-[15px] font-semibold text-brand" aria-hidden="true">Add photo</span>
      )}
      {err ? <span role="alert" className="max-w-[9rem] text-center text-[14px] text-accent-ink">{err}</span> : null}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label={`Choose a photo of ${member.name}`}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          setErr(null);
          try {
            await getRepo().setMemberPhoto(member.id, await resizePhoto(file));
          } catch (x) {
            setErr(x instanceof Error ? x.message : "Couldn't save that photo.");
          } finally {
            setBusy(false);
          }
        }}
      />
    </span>
  );
}
