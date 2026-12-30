import Link from "next/link";
import { BookLink } from "@/components/BookLink";
import { Address, HoursShort, Phones } from "@/components/Facts";
import { nav, site } from "@/content/site";

/* eslint-disable @next/next/no-img-element */
export function Imprint() {
  return (
    <div className="co-end">
      <Link className="ln" href="/privacy-policy">Privacy &amp; terms</Link>
      <img src="/brand/crest-light.svg" alt="Du Beau crest" width={136} height={136} loading="lazy" />
      <a className="ln" href={`mailto:${site.email}`}>{site.email}</a>
    </div>
  );
}

/** The foot of every page but the homepage, which has its own. */
export function Colophon() {
  return (
    <footer className="dk dk--deep">
      <div className="co">
        <div className="st st--2" style={{ justifyItems: "start" }}>
          <Phones />
          <BookLink />
        </div>
        <div className="sm hu st st--2">
          <div><Address /><a className="ln" href={site.address.map}>Directions</a></div>
          <HoursShort />
        </div>
        <nav aria-label="Foot of page">
          {nav.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}
        </nav>
      </div>
      <Imprint />
    </footer>
  );
}
