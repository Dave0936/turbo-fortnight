import { Link } from "react-router-dom";
import { placeName } from "../../../shared/contact";
import { hoursText } from "../../../shared/settings";
import { Icon } from "../../components/Icon";
import { InstallPrompt } from "../../components/InstallPrompt";
import { LOGO_BLACK } from "../../components/ui";
import { useSession } from "../../session";

/**
 * Photo-led welcome: the photo takes whatever height is left, and the white
 * sheet with the headline and buttons always sits in full at the bottom, so
 * nothing is pushed off a short phone.
 */
export function Welcome() {
  const { tenant } = useSession();
  return (
    <div className="phone">
      <main className="welcome">
        <div className="welcome__photo">
          <img src="/assets/photos/welcome-cockapoo.jpg" alt="Freshly groomed cockapoo" />
          <span className="welcome__logo">
            <img src={LOGO_BLACK} alt="Doggywood Pet Grooming" width={64} height={64} />
          </span>
          {tenant?.demoAuth && (
            <Link to="/account" className="welcome__demo">Try the demo</Link>
          )}
        </div>
        <section className="welcome__sheet" aria-label="Welcome">
          <h1 className="welcome__title">Fresh, fluffy &amp; home by teatime</h1>
          <p className="welcome__meta">{tenant ? `${placeName(tenant.address)} · ${hoursText(tenant.salon.hours)}` : "\u00a0"}</p>
          <div className="welcome__actions">
            <Link to="/home" className="dw-btn dw-btn--accent dw-btn--block">
              Book a groom <Icon name="arrow-forward" size={20} />
            </Link>
            <Link to="/account?signin=1" className="dw-btn dw-btn--outline dw-btn--block">
              Sign in with email or phone
            </Link>
          </div>
          <InstallPrompt compact />
        </section>
      </main>
    </div>
  );
}
