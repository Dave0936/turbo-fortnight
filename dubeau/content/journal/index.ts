import type { ImageKey } from "../images";
import { award } from "./award";
import { balayage } from "./balayage";
import { bridal } from "./bridal";
import { winter } from "./winter";

export type Block =
  | { kind: "text"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "quote"; text: string }
  | { kind: "list"; items: { name: string; text: string }[] }
  | { kind: "picture"; image: ImageKey; caption: string };

export type Post = {
  slug: string;
  subject: string;
  title: string;
  standfirst: string;
  image: ImageKey;
  /** "Book this look" opens with this service. */
  service?: string;
  /** The photograph beside it, so the opening one isn’t shown twice. */
  look?: ImageKey;
  /** Drafts are written for the salon to approve, and say so until they do. */
  status: "draft" | "published";
  body: Block[];
};

/** The first is the lead. */
export const posts: Post[] = [balayage, winter, bridal, award];

export const findPost = (slug: string) => posts.find((post) => post.slug === slug);

const words = (block: Block): string => {
  if (block.kind === "list") return block.items.map((i) => `${i.name} ${i.text}`).join(" ");
  if (block.kind === "picture") return block.caption;
  return block.text;
};

/** Whole minutes at 220 words a minute. */
export function readingMinutes(post: Post): number {
  const text = [post.standfirst, ...post.body.map(words)].join(" ");
  return Math.max(1, Math.round(text.split(/\s+/).length / 220));
}
