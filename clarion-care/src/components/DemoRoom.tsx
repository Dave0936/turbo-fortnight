"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Icon } from "@/components/Icon";
import { isSupabaseConfigured } from "@/lib/config";
import { getRoom, joinRoom, lastRoomSync, leaveRoom, onRoomChange, startRoom, type DemoRoom } from "@/lib/repo/local";
import { useNow } from "@/lib/hooks";

/** The demo room this device is in, kept up to date. Demo mode only. */
export function useDemoRoom(): DemoRoom | null {
  const [room, setRoom] = useState<DemoRoom | null>(null);
  useEffect(() => {
    const read = () => setRoom(getRoom());
    read();
    return onRoomChange(read);
  }, []);
  return room;
}

/**
 * In the demo, a link to the carer check-in or the living-room screen carries this device's room,
 * so whoever opens it (a carer's phone, the iPad) joins the same room and sees the same story.
 */
export function useRoomLink(url: string): string {
  const room = useDemoRoom();
  if (isSupabaseConfigured || !room || !url) return url;
  return `${url}${url.includes("?") ? "&" : "?"}room=${room.code}`;
}

/**
 * Small and out of the way on the living-room screen. In a room it shows the number, so a phone
 * can join. Not in a room, it offers to link up: a Home Screen app can't get back to the demo page.
 */
export function TabletRoomTag() {
  const room = useDemoRoom();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const now = useNow(5_000);
  if (room) {
    // Says so when updates have stopped arriving, so it's clear the screen isn't up to date.
    const stale = now.getTime() - lastRoomSync() > 20_000;
    return (
      <span
        className={`pointer-events-none absolute bottom-2 right-4 font-mono text-[15px] ${stale ? "font-bold text-accent-ink" : "text-ink-2 opacity-80"}`}
        aria-hidden="true"
      >
        Demo room {room.code}
        {stale ? " · not getting updates: check the Wi-Fi" : ""}
      </span>
    );
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute bottom-1 right-3 min-h-11 rounded-full px-4 text-[16px] font-semibold text-ink-2 underline underline-offset-4"
      >
        Not linked to a phone. Link it
      </button>
    );
  }
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-6" role="dialog" aria-label="Link this screen to a demo room">
      <form
        className="flex w-full max-w-[560px] flex-col gap-4 rounded-[24px] bg-elevated p-8 text-ink shadow-xl"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!/^[0-9]{4}$/.test(code)) return setMsg("Enter the 4-digit room number from the phone.");
          setBusy(true);
          setMsg(null);
          try {
            await joinRoom(code);
            setOpen(false);
          } catch (err) {
            setMsg(err instanceof Error ? err.message : "Couldn't join that room.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="m-0 font-display text-[30px] font-bold leading-tight">Link to a phone</p>
        <p className="m-0 text-[19px] leading-snug text-ink-2">
          On the phone, open the demo page and tap <b>Start a room</b>. Then enter its 4-digit number here.
        </p>
        <input
          className="cc-input text-center font-mono text-[32px] tracking-[0.3em]"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          aria-label="Room number"
          placeholder="1234"
          autoFocus
        />
        {msg ? <p className="m-0 text-[17px] font-bold text-accent-ink" role="alert">{msg}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="cca-btn cca-btn--secondary" onClick={() => setOpen(false)}>Cancel</button>
          <button type="submit" className="cca-btn cca-btn--primary" disabled={busy}>{busy ? "Joining…" : "Join"}</button>
        </div>
      </form>
    </div>
  );
}

/** Home-page card: start a room, join one, or show the QR code for other devices. */
export function LinkDevicesCard({ origin }: { origin: string }) {
  const room = useDemoRoom();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-wrap items-center gap-6 rounded-[20px] border-[1.5px] border-brand bg-brand-tint p-6" aria-labelledby="room-h">
      {room ? (
        <>
          <div className="flex-none rounded-[12px] bg-white p-3">
            {origin ? (
              <QRCodeSVG value={`${origin}/?room=${room.code}`} size={148} marginSize={0} fgColor="#1E1926" title={`QR code to join demo room ${room.code}`} />
            ) : (
              <span className="block h-[148px] w-[148px]" />
            )}
          </div>
          <div className="min-w-[260px] flex-1">
            <h2 id="room-h" className="m-0 font-display text-[24px] font-semibold">
              You&rsquo;re in demo room <span className="font-mono">{room.code}</span>
            </h2>
            <p className="m-0 mt-2 text-[17px] leading-normal">
              Scan this code with another phone or iPad to join, or enter <b>{room.code}</b> on its home page. Everything done on one device
              shows on the others within a few seconds.
            </p>
            <button type="button" className="cca-btn cca-btn--secondary mt-4" onClick={() => leaveRoom()}>
              Leave room
            </button>
          </div>
        </>
      ) : (
        <div className="min-w-[260px] flex-1">
          <h2 id="room-h" className="m-0 font-display text-[24px] font-semibold">See it update across devices</h2>
          <p className="m-0 mt-2 max-w-[60ch] text-[17px] leading-normal">
            On its own, the demo stays on this device. Start a room to link a phone and an iPad: log a visit on the phone and watch the
            living-room screen change.
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <button type="button" className="cca-btn cca-btn--primary" disabled={busy} onClick={() => void run(startRoom)}>
              <Icon name="users" /> Start a room
            </button>
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  if (!(await joinRoom(code))) setMsg("There's no room with that number. Check the 4 digits and try again.");
                });
              }}
            >
              <label className="flex flex-col gap-1 text-[15px] font-semibold">
                Or join a room
                <input
                  className="cc-input w-[9ch] text-center font-mono text-[20px]"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  placeholder="1234"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  aria-label="4-digit room number"
                />
              </label>
              <button type="submit" className="cca-btn cca-btn--secondary" disabled={busy || code.length !== 4}>
                Join
              </button>
            </form>
          </div>
          {msg ? <p className="m-0 mt-3 text-[16px] font-semibold text-accent-ink" role="alert">{msg}</p> : null}
        </div>
      )}
    </section>
  );
}
