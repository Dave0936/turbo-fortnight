import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BottomNav, ContactActions, DropOffCard, ErrorText, FacebookLinks, LogoButton, Notice, SiteFooter } from "../../components/ui";
import { useSession } from "../../session";

const DEMO_ROLES = [
  { persona: "client", title: "Client: Sarah", note: "Biscuit's owner. Book a groom, see her dogs and follow a groom live.", to: "/dogs" },
  { persona: "owner", title: "Owner: Debbie", note: "Calendar, groomers, yearly series, analytics and Facebook posts.", to: "/admin" },
  { persona: "staff", title: "Groomer: Kerry", note: "Today's run-sheet. Tap a dog to move it to the next step.", to: "/staff" },
] as const;

/** One-tap demo sign-in. Shown only while DEMO_AUTH is on (never in live mode). */
function DemoRoles({ current }: { current?: string }) {
  const { signInAs } = useSession();
  const nav = useNavigate();
  return (
    <section className="dw-card stack-sm" aria-labelledby="demo" style={{ background: "var(--accent)" }}>
      <h2 id="demo" className="h6">{current ? "Switch demo role" : "Try the demo"}</h2>
      <p className="sub2" style={{ color: "var(--ink)" }}>No password needed. Pick who you want to be; you can switch any time from this page.</p>
      {DEMO_ROLES.map((r) => (
        <button
          key={r.persona}
          type="button"
          className="dw-btn dw-btn--block"
          aria-pressed={current === r.persona}
          style={{ height: "auto", minHeight: 64, padding: "12px 20px", flexDirection: "column", alignItems: "flex-start", gap: 2, textAlign: "left", whiteSpace: "normal", lineHeight: 1.3, ...(current === r.persona ? { background: "var(--ground)", color: "var(--ink)" } : {}) }}
          onClick={async () => {
            await signInAs(r.persona);
            nav(r.to);
          }}
        >
          <span style={{ fontSize: 17 }}>{current === r.persona ? `${r.title} (signed in)` : r.title}</span>
          <span style={{ fontSize: 13, fontWeight: 600, opacity: 0.8 }}>{r.note}</span>
        </button>
      ))}
    </section>
  );
}

export function Account() {
  const { tenant, actor, signInAs, signInWithOtp } = useSession();
  const [params] = useSearchParams();
  const [contact, setContact] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="phone">
      <main className="screen screen--nav">
        <header className="app-header">
          <h1 className="h5">{actor ? `Hi ${actor.name.split(" ")[0]}` : "Account"}</h1>
          <LogoButton />
        </header>

        {tenant?.demoAuth && <DemoRoles current={actor ? (actor.role === "admin" ? "owner" : actor.role) : undefined} />}

        {!actor && (
          <section className="dw-card" aria-labelledby="signin">
            <h2 id="signin" className="h7">Sign in with email or phone</h2>
            <p className="sub2">No password: we send a one-tap link by email, or a code by text.</p>
            <label className="dw-field">
              Email or mobile
              <input className="dw-input" value={contact} onChange={(e) => setContact(e.target.value)} autoFocus={params.has("signin")} autoComplete="email" style={{ background: "var(--ground)" }} />
            </label>
            <ErrorText error={error} />
            {msg && <Notice>{msg}</Notice>}
            <button
              className="dw-btn dw-btn--block"
              onClick={async () => {
                setError(null);
                try {
                  setMsg(await signInWithOtp(contact));
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Send my sign-in link
            </button>
          </section>
        )}

        {actor && (
          <section className="stack-sm">
            <p className="sub1">
              Signed in as <b>{actor.name}</b> · {actor.role === "client" ? "Client" : actor.role === "staff" ? "Staff" : "Owner"}
            </p>
            {actor.role !== "client" && (
              <Link className="dw-btn dw-btn--block" to="/staff">
                Open today's run-sheet
              </Link>
            )}
            {(actor.role === "owner" || actor.role === "admin") && (
              <Link className="dw-btn dw-btn--accent dw-btn--block" to="/admin">
                Owner admin
              </Link>
            )}
            {actor.role === "client" && (
              <Link className="dw-btn dw-btn--outline dw-btn--block" to="/dogs">
                My dogs
              </Link>
            )}
            <button className="dw-btn dw-btn--outline dw-btn--block" onClick={() => signInAs(null)}>
              Sign out
            </button>
          </section>
        )}

        <section className="section">
          <h2 className="h6">Get in touch</h2>
          <ContactActions />
          <FacebookLinks />
        </section>
        <DropOffCard />
        <SiteFooter />
      </main>
      <BottomNav />
    </div>
  );
}
