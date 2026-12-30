import { Link } from "react-router-dom";
import { Icon } from "../../components/Icon";
import { InstallPrompt } from "../../components/InstallPrompt";
import { LOGO_BLACK } from "../../components/ui";
import { useSession } from "../../session";

export function Welcome() {
  const { tenant } = useSession();
  const arches = [
    { left: "1.5%", h: "58%", c: "var(--accent-pale)" },
    { left: "21%", h: "79%", c: "var(--accent)" },
    { left: "40%", h: "51%", c: "var(--accent-pale)" },
    { left: "58.5%", h: "70%", c: "var(--accent)" },
    { left: "77.5%", h: "47%", c: "var(--accent-pale)" },
  ];
  return (
    <div className="phone">
      <main className="welcome">
        <img src={LOGO_BLACK} alt="Doggywood Pet Grooming" width={120} height={120} style={{ objectFit: "contain" }} />
        <div style={{ margin: "26px 28px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <h1 style={{ fontSize: 34, lineHeight: 1.12 }}>Fresh, fluffy &amp; home by teatime</h1>
          <p className="sub1 muted" style={{ maxWidth: 300, lineHeight: 1.45 }}>
            Dog grooming at Craigshill Mall, Livingston. Mon–Fri, 09:00–17:00.
          </p>
          {tenant?.demoAuth && (
            <Link to="/account" className="dw-btn dw-btn--sm" style={{ background: "var(--ink)", color: "var(--ground)" }}>
              Try the demo: client, owner or groomer
            </Link>
          )}
          <InstallPrompt compact />
        </div>
        {/* Photo, arches and sign-in share one block below the text, so they can never overlap it. */}
        <div className="welcome__hero">
          <div className="welcome__arches" aria-hidden="true">
            {arches.map((a) => (
              <div key={a.left} className="welcome__arch" style={{ left: a.left, height: a.h, background: a.c }} />
            ))}
          </div>
          <img className="welcome__photo" src="/assets/photos/welcome-cockapoo.jpg" alt="Freshly groomed cockapoo" />
          <div className="welcome__actions">
            <Link to="/account?signin=1" className="dw-btn dw-btn--lg" style={{ flex: 1, height: 64 }}>
              Sign in with email or phone
            </Link>
            <Link to="/home" className="dw-round dw-round--lg dw-round--outline" aria-label="Book as a guest">
              <Icon name="arrow-forward" size={26} />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
