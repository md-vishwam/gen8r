import { Suspense } from "react";
import { LooksScreen } from "@/screens/LooksScreen";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LooksScreen />
    </Suspense>
  );
}
