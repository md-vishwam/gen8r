import { Suspense } from "react";
import { words } from "@/copy/words";
import { AdminActingBar } from "@/screens/AdminActingBar";
import { LoadingState } from "@/ui";

// Screens read the brand from the address, which is only known at request
// time, so each one streams in behind the shared loading state. An admin
// working in the brand sees a bar saying so above every screen.
export default function BrandLayout({ children }: LayoutProps<"/b/[brandId]">) {
  return (
    <Suspense fallback={<LoadingState label={words.common.loading} />}>
      <AdminActingBar />
      {children}
    </Suspense>
  );
}
