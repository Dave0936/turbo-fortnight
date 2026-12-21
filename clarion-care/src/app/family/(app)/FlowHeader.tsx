import Link from "next/link";
import { Icon } from "@/components/Icon";

/** Back arrow + title, for the setup flow (Care Circle Setup → QR Card). */
export function FlowHeader({ title, back }: { title: string; back: string }) {
  return (
    <header className="no-print flex items-center gap-2 border-b-[1.5px] border-line bg-elevated px-3 pb-4 pt-8">
      <Link href={back} className="flex h-12 w-12 items-center justify-center rounded-full text-brand" aria-label="Back">
        <Icon name="arrowLeft" size={28} />
      </Link>
      <h1 className="m-0 font-display text-[28px] font-bold leading-tight">{title}</h1>
    </header>
  );
}
