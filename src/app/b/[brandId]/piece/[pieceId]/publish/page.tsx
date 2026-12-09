import { Suspense } from "react";
import { PublishScreen } from "@/screens/PublishScreen";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PublishScreen />
    </Suspense>
  );
}
