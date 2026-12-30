import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookLink } from "@/components/BookLink";
import { Colophon } from "@/components/Colophon";
import { Plate } from "@/components/Plate";
import { findPost, posts, readingMinutes, type Block } from "@/content/journal";
import { findService, PRICE_TERMS, priceLabel } from "@/content/services";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => posts.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = findPost((await params).slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.standfirst,
    alternates: { canonical: `/blog/${post.slug}` },
    // Drafts can be looked at but not found in a search.
    robots: post.status === "draft" ? { index: false } : undefined,
  };
}

function Part({ block }: { block: Block }) {
  switch (block.kind) {
    case "text": return <p>{block.text}</p>;
    case "heading": return <h2 className="se">{block.text}</h2>;
    case "quote": return <blockquote className="se" aria-hidden="true">{block.text}</blockquote>;
    case "list": return <ul>{block.items.map((item) => <li key={item.name}><b>{item.name}</b>{item.text}</li>)}</ul>;
    case "picture": return (
      <figure>
        <Plate image={block.image} className="r45" sizes="(max-width: 820px) 82vw, 44vw" />
        <figcaption className="sm hu">{block.caption}</figcaption>
      </figure>
    );
  }
}

export default async function ArticlePage({ params }: Props) {
  const post = findPost((await params).slug);
  if (!post) notFound();
  const service = findService(post.service);
  const at = posts.indexOf(post);
  const next = [posts[(at + 1) % posts.length]!, posts[(at + 2) % posts.length]!];
  return (
    <>
      <main>
        <article>
          <header className="op art-hd">
            <p className="sm hu" data-rise>
              <Link className="ln" href="/blog">Journal</Link>, {post.subject.toLowerCase()}, {readingMinutes(post)} min read{post.status === "draft" && ", draft"}
            </p>
            <h1 className="t1" data-head="now" data-clear=""><span data-line>{post.title}</span></h1>
            <p className="w hu" data-rise>{post.standfirst}</p>
          </header>
          <div style={{ padding: "0 var(--m)" }}><Plate image={post.image} className="r169 bleed-m" sizes="(max-width: 820px) 100vw, 82vw" wipe="now" /></div>
          <div className="art">{post.body.map((block, i) => <Part key={i} block={block} />)}</div>
        </article>

        {service && (
          <section className="dk sec fin fin--low">
            <Plate image={post.look ?? service.image} className="r32" sizes="(max-width: 820px) 92vw, 42vw" />
            <div className="st st--2" style={{ justifyItems: "start" }}>
              <h2 className="t1" data-head=""><span data-line>{service.name}</span></h2>
              <p className="hu">{priceLabel(service)} — {PRICE_TERMS}</p>
              <BookLink service={service.id}>Book this look</BookLink>
            </div>
          </section>
        )}

        <section className="sec fin--low" aria-labelledby="next">
          <h2 className="sr" id="next">Read next</h2>
          <div className="nxt">
            {next.map((item) => (
              <Link key={item.slug} href={`/blog/${item.slug}`}>
                <p className="sm hu">{item.subject}, {readingMinutes(item)} min read</p>
                <h3 className="t3" style={{ fontSize: 30 }}>{item.title}</h3>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <Colophon />
    </>
  );
}
