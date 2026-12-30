import type { Metadata } from "next";
import Link from "next/link";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { Plate } from "@/components/Plate";
import { cancellationPolicy } from "@/content/policies";
import { categories, findService, homepageOrder, services } from "@/content/services";
import { hours } from "@/content/site";
import { api, live } from "@/lib/booking-api";
import { timesToAskFor, walkInDays, type TestOption } from "@/lib/booking-times";
import type { Catalogue, PatchTestSlots } from "@/lib/salon/contract";

export const metadata: Metadata = {
  title: "Book",
  description: "Choose a service, sort your patch test and pick a time at Du Beau in Bellsquarry, Livingston.",
  alternates: { canonical: "/book" },
};

type Props = { searchParams: Promise<{ service?: string | string[]; test?: string }> };

export default async function BookPage({ searchParams }: Props) {
  const asked = await searchParams;
  const initial = findService([asked.service].flat()[0])?.id ?? homepageOrder[0]!;

  // The diary owns prices, tiers and policy once it is connected. If it is down, the page still opens.
  let book: Catalogue | null = null;
  let patchTests: PatchTestSlots | null = null;
  if (live) [book, patchTests] = await Promise.all([api.catalogue().catch(() => null), api.patchTests().catch(() => null)]);

  const list = services.flatMap((service) => {
    const own = book?.services.find((s) => s.id === service.id);
    if (own && !own.bookableOnline) return [];
    return [{
      id: service.id,
      name: own?.name ?? service.name,
      note: service.note,
      priceFrom: own ? (own.fromPence === null ? null : own.fromPence / 100) : service.priceFrom,
      requiresPatchTest: own?.requiresPatchTest ?? service.requiresPatchTest,
      tiers: own?.tiers ?? service.tiers,
      group: categories.find((c) => c.id === service.category)!.name,
    }];
  });

  const tests: TestOption[] = patchTests
    ? [
        ...(patchTests.walkIn ? [{ value: `walk:${patchTests.walkIn.date}`, date: patchTests.walkIn.date, startMin: null, label: "Today" }] : []),
        ...patchTests.slots.slice(0, 3).map((s) => ({ value: `slot:${s.date}:${s.startMin}`, date: s.date, startMin: s.startMin, label: "" })),
      ]
    : walkInDays(hours);

  return (
    <BookingFlow
      key={initial}
      live={live}
      services={list}
      stylists={book?.stylists ?? []}
      initial={initial}
      testOnly={asked.test === "only"}
      times={live ? { days: [], date: null, times: [] } : timesToAskFor(hours, {})}
      tests={tests}
      policyVersion={book?.policy.version ?? cancellationPolicy.version}
      policyFrom={book?.policy.inUseFrom ?? cancellationPolicy.inUseFrom}
      policy={<Link className="ln" href="/privacy-policy#booking-terms">Read it in full</Link>}
      picture={<Plate image="reception" sizes="(max-width: 820px) 1px, 42vw" wipe="none" priority />}
    />
  );
}
