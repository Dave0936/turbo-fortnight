"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { Field, Notice } from "./ui";
import { DEMO_COOKIES, isSupabaseConfigured } from "@/lib/config";
import { getBrowserSupabase } from "@/lib/supabase/client";

type Area = "admin" | "family";

const COPY: Record<Area, { title: string; sub: string; demo: string; demoSub: string }> = {
  admin: {
    title: "Care provider sign-in",
    sub: "For care providers and council teams managing client households.",
    demo: "Enter Demo Admin",
    demoSub: "Signs you in as Fiona Grant, Forth Valley Care.",
  },
  family: {
    title: "Care Circle sign-in",
    sub: "For family members and Power of Attorney holders.",
    demo: "Enter demo as David",
    demoSub: "David is Margaret's son and holds her Welfare LPA.",
  },
};

function safeNext(n: string | null, area: Area) {
  return n && n.startsWith(`/${area}`) && !n.startsWith("//") ? n : `/${area}`;
}

export function LoginCard({ area }: { area: Area }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"), area);
  const copy = COPY[area];
  const invited = params.get("invite");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "calm" | "flag"; text: string } | null>(
    params.get("error") === "link" ? { tone: "flag", text: "That sign-in link has expired or was already used. Please ask for a new one." } : null,
  );

  function enterDemo() {
    document.cookie = `${DEMO_COOKIES[area]}=1; Max-Age=${60 * 60 * 24 * 30}; path=/; SameSite=Lax`;
    router.replace(next);
    router.refresh();
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await getBrowserSupabase().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setMsg({ tone: "flag", text: "That email and password didn't match. You can also use a sign-in link." });
    router.replace(next);
    router.refresh();
  }

  async function sendLink() {
    if (!email) return setMsg({ tone: "flag", text: "Enter your email address first." });
    setBusy(true);
    setMsg(null);
    const { error } = await getBrowserSupabase().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: false },
    });
    setBusy(false);
    setMsg(
      error
        ? { tone: "flag", text: "We couldn't send a link to that address. Has the care team invited you yet?" }
        : { tone: "calm", text: `A sign-in link is on its way to ${email}. It works once and lasts an hour.` },
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex justify-center">
          <Logo height={44} />
        </div>
        <div className="rounded-[20px] border-[1.5px] border-line bg-elevated p-6" style={{ boxShadow: "var(--shadow-card)" }}>
          <h1 className="m-0 font-display text-[28px] font-bold leading-tight">{copy.title}</h1>
          <p className="m-0 mt-2 text-[16px] leading-normal text-ink-2">{copy.sub}</p>

          {invited ? (
            <div className="mt-4">
              <Notice>You&rsquo;ve been invited to a Care Circle. Sign in with the email address the invite was sent to.</Notice>
            </div>
          ) : null}

          {!isSupabaseConfigured ? (
            <div className="mt-6 flex flex-col gap-3">
              <button type="button" className="cca-btn cca-btn--primary cca-btn--block" onClick={enterDemo}>
                {copy.demo}
              </button>
              <p className="m-0 text-center text-[15px] text-ink-2">{copy.demoSub}</p>
              <Notice tone="flag">
                Demo mode: Supabase isn&rsquo;t connected yet, so data stays in this browser. Add the keys in <code>.env.local</code> to switch on real accounts.
              </Notice>
            </div>
          ) : (
            <form className="mt-6 flex flex-col gap-4" onSubmit={signIn}>
              <Field label="Email address">
                <input className="cc-input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Password">
                <input className="cc-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
              <button type="submit" className="cca-btn cca-btn--primary cca-btn--block" disabled={busy || !password}>
                <Icon name="lock" />
                Sign in
              </button>
              <button type="button" className="cca-btn cca-btn--secondary cca-btn--block" disabled={busy} onClick={sendLink}>
                <Icon name="mail" />
                Email me a sign-in link
              </button>
            </form>
          )}
          {!isSupabaseConfigured && msg ? <div className="mt-4"><Notice tone={msg.tone}>{msg.text}</Notice></div> : null}
        </div>
        <p className="mt-6 text-center text-[15px] text-ink-2">
          <a className="inline-flex min-h-11 items-center font-bold text-brand" href="/">Back to the demo hub</a>
        </p>
      </div>
    </main>
  );
}
