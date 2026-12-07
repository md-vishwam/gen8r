import type { Metadata } from "next";
import { LinkScreen } from "@/screens/LinkScreen";

export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false } };

export default function Page() {
  return <LinkScreen />;
}
