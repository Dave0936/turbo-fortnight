import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { privacyPolicy } from "@/content/policies";
import { posts } from "@/content/journal";

/** Drafts are left out until they are approved. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/hair", "/portfolio", "/book", "/faq", "/blog"];
  if (privacyPolicy.status !== "draft") pages.push("/privacy-policy");
  return [...pages, ...posts.filter((post) => post.status === "published").map((post) => `/blog/${post.slug}`)].map((path) => ({ url: site.url + path }));
}
