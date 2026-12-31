import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatDate, formatTime, salonNow } from "../../../shared/calendar";
import { mapLink, placeName } from "../../../shared/contact";
import { formatMoney } from "../../../shared/scheduling";
import { offered, packageCategories, saysFrom, smallest } from "../../../shared/settings";
import { Icon } from "../../components/Icon";
import { InstallPrompt } from "../../components/InstallPrompt";
import { BottomNav, LogoButton, SiteFooter, SkeletonRows, useLoad } from "../../components/ui";
import { useSession } from "../../session";

export function Home() {
  const { tenant, salon, setDraft } = useSession();
  const nav = useNavigate();
  const [tab, setTab] = useState<string>("all");
  const [q, setQ] = useState("");
  const packages = useMemo(() => offered(salon.packages), [salon]);
  const { data } = useLoad<any>(packages.length ? `/availability?packageId=${packages[0].id}&days=7` : null);
  const tabs = [{ id: "all", label: "All" }, ...packageCategories.filter((c) => packages.some((p) => p.category === c.id))];
  const shown = useMemo(
    () => packages.filter((p) => (tab === "all" || p.category === tab) && (!q || `${p.name} ${p.description}`.toLowerCase().includes(q.toLowerCase()))),
    [packages, tab, q],
  );
  const today = salonNow().date;
  const next = data?.next;
  const panelText = data?.closedMessage ?? (next ? (next.date === today ? `Next free slot today at ${formatTime(next.startMin)}` : `Next slot ${formatDate(next.date)}, ${formatTime(next.startMin)}`) : data ? "Call us for the next free slot" : "Checking today's slots…");

  const start = (packageId: string) => {
    setDraft({ packageId });
    nav("/book");
  };

  return (
    <div className="phone">
      <main className="screen screen--nav">
        <header className="app-header">
          {tenant ? (
            <a className="loc" href={mapLink(tenant.address)} target="_blank" rel="noopener">
              <Icon name="location" /> {placeName(tenant.address)}
            </a>
          ) : <span />}
          <div className="row" style={{ gap: 8 }}>
            {tenant && (
              <a className="dw-round dw-round--outline" href={tenant.facebook.messageUrl ?? tenant.facebook.followUrl} target="_blank" rel="noopener" aria-label="Message us on Facebook">
                <Icon name="chat" />
              </a>
            )}
            <LogoButton />
          </div>
        </header>
        <h1 className="h-hero">Pamper your pup with a proper Doggywood groom.</h1>
        <label className="dw-search">
          <Icon name="search" />
          <span className="sr-only">Search grooms</span>
          <input placeholder="Search grooms…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="dw-tabs" role="tablist" aria-label="Groom types">
          {tabs.map((c) => (
            <button key={c.id} role="tab" aria-selected={tab === c.id} onClick={() => setTab(c.id)}>
              {c.label}
            </button>
          ))}
        </div>

        <section className="hero-card" aria-label="Next available slot">
          <img src="/assets/photos/salon-blowdry.jpg" alt="" />
          <div className="hero-card__panel">
            <p>{panelText}</p>
            <Link to="/book" className="dw-btn dw-btn--accent dw-btn--sm" style={{ alignSelf: "flex-start" }}>
              Book now
            </Link>
            {data?.closedMessage && (
              <a href={tenant?.facebook.messageUrl ?? tenant?.facebook.followUrl} target="_blank" rel="noopener" className="tap" style={{ color: "var(--ground)", fontSize: 13, fontWeight: 700 }}>
                Message us on Facebook
              </a>
            )}
          </div>
        </section>

        <InstallPrompt />

        <section className="section">
          <div className="section__head">
            <h2 className="h6">Popular grooms</h2>
            <Link className="link-btn tap" to="/book">See all</Link>
          </div>
          <div className="grid-2">
            {shown.map((p) => (
              <button key={p.id} type="button" className="dw-service" style={{ border: 0, padding: 0, textAlign: "left", cursor: "pointer", width: "100%" }} onClick={() => start(p.id)}>
                <img src={p.photo} alt="" />
                <span className="dw-service__name">{p.name}</span>
                <span className="dw-service__go dw-round dw-round--sm" aria-hidden="true">
                  <Icon name="north-east" />
                </span>
                <span className="dw-service__price dw-tag dw-tag--ink">
                  {saysFrom(salon, p) ? "from " : ""}
                  {formatMoney(p.basePrice)}
                </span>
              </button>
            ))}
            {!!tenant && !shown.length && <p className="sub2">No grooms match "{q}".</p>}
          </div>
          {!tenant && <SkeletonRows n={2} h={150} />}
          {tenant && <p className="sub2">{salon.pricesConfirmed ? `Prices are for ${smallest(salon)} dogs. Bigger dogs and matted coats can cost more.` : `Prices are a guide for ${smallest(salon)} dogs; add-ons and coat assessments are confirmed on inspection.`}</p>}
        </section>
        <SiteFooter />
      </main>
      <BottomNav />
    </div>
  );
}
