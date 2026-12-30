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
    <main className="book-seam px-margin pb-[max(6.5rem,11vw)] pt-[max(3.5rem,8vw)] lg:flex lg:items-start lg:justify-between">
      {/* The key resets the form when a link arrives with a different service. */}
      <BookingForm key={initial.id} looks={looks} initial={initial.id}>
        <h1 className="caps text-opening tracking-[0.012em] md:text-[5vw]">
          <Line>Book an</Line> <Line>appointment</Line>
        </h1>
      </BookingForm>
    </main>
  );
}
