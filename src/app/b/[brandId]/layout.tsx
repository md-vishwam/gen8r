import { Suspense } from "react";
import { words } from "@/copy/words";
import { LoadingState } from "@/ui";

// Screens read the brand from the address, which is only known at request
// time, so each one streams in behind the shared loading state.
export default function BrandLayout({ children }: LayoutProps<"/b/[brandId]">) {
  return <Suspense fallback={<LoadingState label={words.common.loading} />}>{children}</Suspense>;
}
