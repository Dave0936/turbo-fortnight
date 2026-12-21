"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Icon } from "@/components/Icon";
import { getRoom, joinRoom, leaveRoom, onRoomChange, startRoom, type DemoRoom } from "@/lib/repo/local";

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

/** Small and out of the way on the living-room screen, so a visitor can join from their phone. */
export function TabletRoomTag() {
  const room = useDemoRoom();
  if (!room) return null;
  return (
    <span className="pointer-events-none absolute bottom-2 right-4 font-mono text-[15px] text-ink-2 opacity-80" aria-hidden="true">
      Demo room {room.code}
    </span>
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
