"use client";

import type { Stripe, StripeElements } from "@stripe/stripe-js";
// The "pure" entry fetches nothing from Stripe until a card form is opened.
import { loadStripe } from "@stripe/stripe-js/pure";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Intent } from "@/lib/salon/contract";

const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
export const cardsOnline = Boolean(key);

export type CardHandle = { confirm: () => Promise<{ intentId: string } | { problem: string }> };

const appearance = {
  theme: "flat" as const,
  variables: { colorPrimary: "#231f1c", colorBackground: "#f4f2ee", colorText: "#231f1c", colorDanger: "#8a2f26", borderRadius: "0px", fontFamily: "DM Sans, system-ui, sans-serif" },
};

/** Stripe's own card fields. The number goes straight to them and never touches this site. */
export function CardField({ intent, kind, ref }: { intent: Intent; kind: "card" | "deposit"; ref: Ref<CardHandle> }) {
  const slot = useRef<HTMLDivElement>(null);
  const stripe = useRef<Stripe | null>(null);
  const elements = useRef<StripeElements | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let gone = false;
    loadStripe(key!).then(
      (loaded) => {
        if (gone || !loaded || !slot.current) return;
        stripe.current = loaded;
        elements.current = loaded.elements({ clientSecret: intent.clientSecret, appearance });
        const card = elements.current.create("payment");
        card.on("ready", () => setState("ready"));
        card.on("loaderror", () => setState("failed"));
        card.mount(slot.current);
      },
      () => setState("failed"),
    );
    return () => {
      gone = true;
      elements.current?.getElement("payment")?.destroy();
    };
  }, [intent.clientSecret]);

  useImperativeHandle(ref, () => ({
    async confirm() {
      if (!stripe.current || !elements.current) return { problem: "The card form hasn’t loaded. Try again, or ask us to take it by phone." };
      const options = { elements: elements.current, redirect: "if_required" as const, confirmParams: { return_url: window.location.href } };
      const { error } = kind === "card" ? await stripe.current.confirmSetup(options) : await stripe.current.confirmPayment(options);
      return error ? { problem: error.message ?? "Your bank didn’t accept that card. Nothing was taken." } : { intentId: intent.id };
    },
  }), [intent.id, kind]);

  return (
    <div className="crd">
      {state === "loading" && <p className="sm hu">Opening Stripe’s card form…</p>}
      {state === "failed" && <p className="sm">The card form won’t load. Choose “By phone” and we’ll take it when we ring.</p>}
      <div ref={slot} />
      <p className="sm hu">Kept by Stripe. The salon never sees your card number.</p>
    </div>
  );
}
