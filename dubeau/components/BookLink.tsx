import Link from "next/link";
import type { ReactNode } from "react";
import { bookingHref } from "@/lib/booking";

type Props = {
  service?: string;
  className?: string;
  children: ReactNode;
  onFocus?: () => void;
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
      className={`inline-flex h-14 items-center justify-self-start px-10 text-meta tracking-[0.04em] transition-colors duration-600 ease-damped ${colours}`}
    >
      Book Appointment
    </BookLink>
  );
}
