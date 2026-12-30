import Link from "next/link";
import type { ReactNode } from "react";
import { bookingHref } from "@/lib/booking";

type Props = {
  service?: string;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
};

export function BookLink({ service, className, children, ...rest }: Props) {
  return (
    <Link href={bookingHref(service)} className={className} {...rest}>
      {children}
    </Link>
  );
}

export function BookButton({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const colours =
    tone === "dark"
      ? "bg-espresso text-plaster hover:bg-umber"
      : "bg-plaster text-espresso hover:bg-clay";
  return (
    <BookLink
      className={`inline-flex h-15 items-center justify-self-start px-9.5 text-base transition-colors duration-500 ease-damped ${colours}`}
    >
      Book Appointment
    </BookLink>
  );
}
