"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { GrabSheetForm } from "@/components/GrabSheetForm";
import { Notice } from "@/components/ui";
import { FlowHeader } from "../../FlowHeader";
import { useFamily } from "../../FamilyContext";

/** Welfare PoA admin edits the grab-sheet. Family members are sent back with an explanation. */
export default function EditGrabSheetPage() {
  const router = useRouter();
  const { bundle, isPoa, refresh } = useFamily();
  const h = bundle.household;
  return (
    <div className="min-h-dvh">
      <FlowHeader title="Edit Grab-Sheet" back="/family/emergency" />
      <main className="flex flex-col gap-5 px-5 py-6">
        {isPoa ? (
          <>
            <p className="m-0 text-[16px] text-ink-2">
              Paramedics read this in seconds. Keep it short and plain. The care team sees your changes straight away.
            </p>
            <GrabSheetForm
              householdId={h.id}
              name={h.display_name}
              sheet={bundle.sheet}
              onDone={() => {
                void refresh();
                router.push("/family/emergency");
              }}
              onCancel={() => router.push("/family/emergency")}
            />
          </>
        ) : (
          <>
            <Notice>Only the Welfare PoA admin and the care team can change the grab-sheet.</Notice>
            <Link href="/family/emergency" className="cca-btn cca-btn--secondary">Back to the grab-sheet</Link>
          </>
        )}
      </main>
    </div>
  );
}
