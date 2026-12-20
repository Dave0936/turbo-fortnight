import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatPhone } from "../../shared/format";
import { LOGO_BLACK, SiteFooter } from "./ui";
import { useSession } from "../session";

/**
 * Admin-only mode (CLIENT_PORTAL=off): the client pages are switched off and
 * visitors see a short "call us" page with a staff sign-in. Staff and the
 * owner can still open everything.
 */
export function ClientGate({ children }: { children: ReactNode }) {
  const { tenant, actor } = useSession();
  if (!tenant || tenant.clientPortal !== false) return <>{children}</>;
  if (actor && actor.role !== "client") return <>{children}</>;
  return (
    <div className="phone">
      <main className="screen" style={{ alignItems: "center", textAlign: "center", justifyContent: "center" }}>
        <img src={LOGO_BLACK} alt="Doggywood Pet Grooming" width={120} height={120} style={{ objectFit: "contain" }} />
        <h1 className="h5">Book by phone for now</h1>
        <p className="sub1" style={{ maxWidth: 320, lineHeight: 1.45 }}>
          Online booking isn't open yet. Call us on {tenant.phone.display} and we'll find a time for your dog.
        </p>
        <a className="dw-btn dw-btn--block" href={`tel:${tenant.phone.e164}`} style={{ maxWidth: 360 }}>Call {formatPhone(tenant.phone.e164)}</a>
        <Link className="dw-btn dw-btn--outline dw-btn--block" to="/account?signin=1" style={{ maxWidth: 360 }}>Staff sign-in</Link>
        <SiteFooter />
      </main>
    </div>
  );
}
