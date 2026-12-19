import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatDate, formatTime, salonNow } from "../../../shared/calendar";
import { formatMoney } from "../../../shared/scheduling";
import { homeCategories, packages } from "../../../shared/tenant";
import { Icon } from "../../components/Icon";
import { BottomNav, FacebookLinks, LogoButton, SiteFooter, useLoad } from "../../components/ui";
import { useSession } from "../../session";

export function Home() {
  const { tenant, setDraft } = useSession();
  const nav = useNavigate();
  const [tab, setTab] = useState<string>("all");
  const [q, setQ] = useState("");
  const { data } = useLoad<any>("/availability?packageId=full_groom&days=7");
  const shown = useMemo(
    () => packages.filter((p) => (tab === "all" || p.category === tab) && (!q || `${p.name} ${p.description}`.toLowerCase().includes(q.toLowerCase()))),
    [tab, q],
  );
  const today = salonNow().date;
  const next = data?.next;
  const panelText = data?.closedMessage ?? (next ? (next.date === today ? `Next free slot today at ${formatTime(next.startMin)}` : `Next slot ${formatDate(next.date)}, ${formatTime(next.startMin)}`) : "Checking today's slots…");

  const start = (packageId: string) => {
    setDraft({ packageId });
    nav("/book");
  };

  return (
    <div className="phone">
      <main className="screen screen--nav">
        <header className="app-header">
          <a className="loc" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Craigshill Mall Livingston EH54 5ED")}`} target="_blank" rel="noopener">
            <Icon name="location" /> Craigshill Mall, Livingston <Icon name="chevron-down" />
          </a>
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
          <input placeholder="Search grooms, add-ons…" value={q} onChange={(e) => setQ(e.target.value)} />
          <svg className="dw-search__tune" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z" /></svg>
        </label>
        <div className="dw-tabs" role="tablist" aria-label="Groom types">
          {homeCategories.map((c) => (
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
              <a href={tenant?.facebook.messageUrl ?? tenant?.facebook.followUrl} target="_blank" rel="noopener" style={{ color: "var(--ground)", fontSize: 13, fontWeight: 700 }}>
                Message us on Facebook
              </a>
            )}
          </div>
        </section>

        <section className="section">
          <div className="section__head">
            <h2 className="h6">Popular grooms</h2>
            <button className="link-btn" onClick={() => setTab("all")}>See all</button>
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
                  {tenant?.pricesConfirmed ? "" : "from "}
                  {formatMoney(p.basePrice)}
                </span>
              </button>
            ))}
            {!shown.length && <p className="sub2">No grooms match "{q}".</p>}
          </div>
          {!tenant?.pricesConfirmed && <p className="sub2">Prices are a guide for small dogs; add-ons and coat assessments are confirmed on inspection.</p>}
        </section>
        <FacebookLinks variant="inline" />
        <SiteFooter />
      </main>
      <BottomNav />
    </div>
  );
}
