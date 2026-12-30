import type { Metadata } from "next";
import { BookingForm } from "@/components/BookingForm";
import { Line } from "@/components/Line";
import { findService, services } from "@/content/services";
import { getImage } from "@/lib/images";

export const metadata: Metadata = {
  title: "Book an appointment",
  description:
    "Ask for an appointment at Du Beau in Bellsquarry, Livingston. We phone back to settle the time.",
  alternates: { canonical: "/book" },
};

type Props = { searchParams: Promise<{ service?: string | string[] }> };

export default async function BookPage({ searchParams }: Props) {
  const { service } = await searchParams;
  const initial = findService(Array.isArray(service) ? service[0] : service);
  const looks = services.map((item) => ({ service: item, image: getImage(item.image) }));
  return (
    <main className="book-seam issue-grid relative gap-y-11 overflow-x-clip px-margin pb-[clamp(4.5rem,7vw,8rem)] pt-[clamp(2.5rem,4.2vw,5.75rem)]">
      <h1 className="caps relative z-10 text-[12.4vw] leading-[0.86] tracking-[-0.025em] [word-spacing:0.1em] max-lg:order-1 lg:col-span-12 lg:text-[9.6vw]">
        <Line>Book an</Line>{" "}
        <Line className="voice ml-[0.3em] pb-[0.14em] text-[1.5em] leading-[0.68] lg:ml-[0.7em]">
          appointment
        </Line>
      </h1>
      {/* The key resets the form when a link arrives with a different service. */}
      <BookingForm key={initial.id} looks={looks} initial={initial.id} />
    </main>
  );
}
