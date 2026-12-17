import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { TabletScreen } from "./TabletScreen";

export const metadata: Metadata = { title: "Living room" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, themeColor: "#F6F5F8" };

export default function TabletPage() {
  return (
    <Suspense>
      <TabletScreen />
    </Suspense>
  );
}
