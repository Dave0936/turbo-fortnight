import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginCard } from "@/components/LoginCard";

export const metadata: Metadata = { title: "Provider sign-in" };

export default function AdminLogin() {
  return (
    <Suspense>
      <LoginCard area="admin" />
    </Suspense>
  );
}
