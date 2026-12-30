import type { Metadata } from "next";
import Link from "next/link";
import { Colophon } from "@/components/Colophon";
import { Title } from "@/components/Lines";
import { Plate } from "@/components/Plate";
import { posts, readingMinutes } from "@/content/journal";

export const metadata: Metadata = {
  title: "The journal",
  description: "Colour care, the seasons, wedding hair and news from Du Beau in Bellsquarry, Livingston.",
  alternates: { canonical: "/blog" },
};

export default function JournalPage() {
  const [lead, ...rest] = posts;
  return (
    <>
      <main>
        <section className="op op-mid"><Title className="t0" caps="The journal" now /></section>
        {lead && (
          <Link href={`/blog/${lead.slug}`} className="lead">
            <Plate image={lead.image} className="r32" alt="" sizes="(max-width: 820px) 92vw, 58vw" wipe="now" />
            <div className="st" style={{ gap: 20 }}>
              <p className="sm hu">{lead.subject}, {readingMinutes(lead)} min read</p>
              <h2 className="t1">{lead.title}</h2>
              <p className="hu">{lead.standfirst}</p>
              <span className="ln sm">Read it</span>
            </div>
          </Link>
        )}
        <section className="tp sec" style={{ paddingTop: "6cqw" }} aria-label="More from the journal">
          <div className="rows">
            {rest.map((post) => (
              <Link key={post.slug} href={`/blog/${post.slug}`} className="jr">
                <Plate image={post.image} className="r45" alt="" sizes="(max-width: 820px) 150vw, 38vw" />
                <div className="st"><h2 className="t1">{post.title}</h2><p className="hu">{post.standfirst}</p></div>
                <p className="sm hu">{post.subject}<br />{readingMinutes(post)} min read</p>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <Colophon />
    </>
  );
}
