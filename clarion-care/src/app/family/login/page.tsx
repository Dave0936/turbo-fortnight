import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginCard } from "@/components/LoginCard";

export const metadata: Metadata = { title: "Care Circle sign-in" };

export default function FamilyLogin() {
  return (
    <Suspense>
      <LoginCard area="family" />
    </Suspense>
  );
}
