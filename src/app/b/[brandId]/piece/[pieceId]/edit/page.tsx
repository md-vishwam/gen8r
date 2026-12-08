import { Suspense } from "react";
import { EditScreen } from "@/screens/EditScreen";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <EditScreen />
    </Suspense>
  );
}
