import Link from "next/link";
import type { ReactNode } from "react";
import { bookingHref } from "@/lib/booking";

export function BookLink({ service, className = "cta", children = "Book appointment", label }: {
  service?: string;
  className?: string;
  children?: ReactNode;
  label?: string;
}) {
  return (
    <Link href={bookingHref(service)} className={className} aria-label={label}>
      {children}
    </Link>
  );
}
