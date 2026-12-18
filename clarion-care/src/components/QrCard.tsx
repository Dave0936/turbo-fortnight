"use client";

import { QRCodeSVG } from "qrcode.react";
import { Logo } from "./Logo";

/**
 * The printable cupboard card (UI-04). Heather strip, logo, plain instructions and a real QR code
 * pointing at the write-only handover page.
 */
export function QrCard({ url, name, active = true }: { url: string; name: string; active?: boolean }) {
  return (
    <div className="print-area mx-auto w-full max-w-[360px] overflow-hidden rounded-[20px] border-[1.5px] border-line bg-white shadow-[0_6px_24px_rgba(30,25,38,0.10)] text-[#1E1926]" data-theme="good-day">
      <div className="h-3 bg-[#5B3765]" />
      <div className="flex flex-col items-center gap-4 px-6 pb-6 pt-5 text-center">
        <Logo height={34} />
        <div>
          <p className="m-0 font-display text-[30px] font-bold leading-tight">Visit Check-In</p>
          <p className="m-0 mt-1 text-[17px] leading-snug text-[#1E1926]">
            Scan to leave a quick note for {name}&rsquo;s family (20 seconds, no app needed)
          </p>
        </div>
        <div className={`bg-white p-1 ${active ? "" : "opacity-30"}`}>
          <QRCodeSVG value={url} size={200} level="M" marginSize={0} fgColor="#1E1926" title={`Check-in link for ${name}`} />
        </div>
        {!active ? <p className="m-0 text-[15px] font-bold text-[#8F5208]">This card is switched off</p> : null}
      </div>
    </div>
  );
}
