import type { Metadata } from "next";
import { Suspense } from "react";
import { StopEmailsScreen } from "@/screens/StopEmailsScreen";

export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <StopEmailsScreen />
    </Suspense>
  );
}
