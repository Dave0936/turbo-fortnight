import type { Metadata } from "next";
import { Handover } from "./Handover";

export const metadata: Metadata = { title: "Visit check-in", referrer: "no-referrer" };

export default async function VisitPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <Handover slug={decodeURIComponent(slug).toLowerCase()} />;
}
