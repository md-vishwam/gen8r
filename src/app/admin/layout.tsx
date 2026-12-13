import type { Metadata } from "next";
import { type ReactNode, Suspense } from "react";
import { words } from "@/copy/words";
import { LoadingState } from "@/ui";

export const metadata: Metadata = { title: "Gen8r admin", robots: { index: false } };

// Admin pages read from the address and the session, known only at request time.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<LoadingState label={words.common.loading} />}>{children}</Suspense>;
}
