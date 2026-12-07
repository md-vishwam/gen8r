import { Suspense } from "react";
import { SignInScreen } from "@/screens/SignInScreen";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SignInScreen />
    </Suspense>
  );
}
