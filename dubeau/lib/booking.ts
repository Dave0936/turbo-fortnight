/**
 * Where a "Book" link goes. With a provider configured the client is handed
 * straight over with the service attached; otherwise the built-in form opens
 * with that service already chosen.
 */
export function bookingHref(serviceId?: string): string {
  const provider = process.env.NEXT_PUBLIC_BOOKING_URL;
  if (provider) {
    const url = new URL(provider);
    if (serviceId) url.searchParams.set("service", serviceId);
    return url.toString();
  }
  return serviceId ? `/book?service=${encodeURIComponent(serviceId)}` : "/book";
}
