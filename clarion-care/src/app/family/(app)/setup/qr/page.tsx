"use client";

import { useEffect, useState } from "react";
import { useRoomLink } from "@/components/DemoRoom";
import { Icon } from "@/components/Icon";
import { QrCard } from "@/components/QrCard";
import { FlowHeader } from "../../FlowHeader";
import { useFamily } from "../../FamilyContext";

export default function QrCardPage() {
  const { bundle } = useFamily();
  const h = bundle.household;
  const [origin, setOrigin] = useState("");
  const [shared, setShared] = useState<string | null>(null);
  useEffect(() => setOrigin(location.origin), []);
  const url = useRoomLink(`${origin}/v/${h.slug}`);

  async function share() {
    const data = { title: `${h.display_name}'s visit check-in`, text: `Quick visit check-in for ${h.display_name}`, url };
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared("Link copied");
    } catch {
      setShared(null);
    }
    setTimeout(() => setShared(null), 2500);
  }

  return (
    <>
      <FlowHeader title={`${h.display_name}'s QR Card`} back="/family/setup" />
      <main className="flex flex-col gap-5 px-5 pb-8 pt-6">
        {origin ? <QrCard url={url} name={h.display_name} active={h.qr_active} /> : <div className="h-[420px]" />}
        <p className="no-print m-0 rounded-[16px] border-[1.5px] border-line bg-brand-tint px-5 py-4 text-center text-[17px] leading-snug">
          Stick inside a kitchen cupboard door.
          <br />
          Strictly write-only for privacy.
        </p>
        <div className="no-print mt-2 flex flex-col gap-4">
          <button type="button" className="cca-btn cca-btn--primary cca-btn--block" onClick={() => window.print()}>
            Print / Save PDF
          </button>
          <button type="button" className="cca-btn cca-btn--secondary cca-btn--block" onClick={share}>
            {shared ? <><Icon name="check" /> {shared}</> : "Share Link"}
          </button>
        </div>
      </main>
    </>
  );
}
