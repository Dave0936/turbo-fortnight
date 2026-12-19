import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BottomNav, ContactActions, DropOffCard, ErrorText, FacebookLinks, LogoButton, Notice, SiteFooter } from "../../components/ui";
import { useSession } from "../../session";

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
            {tenant?.demoAuth && (
              <div className="stack-sm">
                <p className="label">Preview as (demo data)</p>
                <div className="row wrap" style={{ gap: 8 }}>
                  <button className="dw-chip" onClick={() => signInAs("client")}>Sarah (client)</button>
                  <button className="dw-chip" onClick={() => signInAs("staff")}>Kerry (staff)</button>
                  <button className="dw-chip" onClick={() => signInAs("owner")}>Debbie (owner)</button>
                </div>
              </div>
            )}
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
