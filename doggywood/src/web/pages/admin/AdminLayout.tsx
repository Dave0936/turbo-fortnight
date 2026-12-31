import { NavPill } from "../../motion";
import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { LOGO_WHITE, Notice } from "../../components/ui";
import { useSession } from "../../session";

const tabs = [
  { to: "/staff", label: "Run-sheet" },
  { to: "/admin/calendar", label: "Calendar" },
  { to: "/admin/clients", label: "Clients" },
  { to: "/admin/groomers", label: "Groomers" },
  { to: "/admin/series", label: "Yearly series" },
  { to: "/admin/prices", label: "Prices" },
  { to: "/admin/analytics", label: "Analytics" },
  { to: "/admin/facebook", label: "Facebook" },
  { to: "/admin/settings", label: "Settings" },
];

export function AdminLayout({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const { actor, ready } = useSession();
  const allowed = actor && (actor.role === "owner" || actor.role === "admin");
  return (
    <div className="admin">
      <header className="dw-topbar">
        <Link to="/admin" className="dw-topbar__brand" style={{ textDecoration: "none" }}>
          <img src={LOGO_WHITE} alt="" />
          Doggywood admin
        </Link>
        <nav aria-label="Admin">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to}>
              {({ isActive }) => (
                <>
                  {isActive && <NavPill id="admin-tab" />}
                  {t.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <span className="dw-topbar__user">{actor ? `${actor.name} · ${actor.role === "owner" ? "Owner" : actor.role}` : ""}</span>
      </header>
      <main className="admin-main">
        {!ready ? null : !allowed ? (
          <Notice>
            These pages are for the owner only. <Link to="/account?signin=1">Sign in as the owner</Link>.
          </Notice>
        ) : (
          <>
            <div className="admin-title">
              <div className="stack-sm" style={{ gap: 4 }}>
                <span className="owner-only">Owner only</span>
                <h1 className="h4">{title}</h1>
              </div>
              {action}
            </div>
            {children}
          </>
        )}
      </main>
    </div>
  );
}
