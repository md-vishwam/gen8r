"use client";

import { adminApi } from "@/client/adminApi";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { adminWords } from "@/copy/admin";
import { ActingBar } from "@/ui";
import { useIds } from "./shared";

// Tells an admin, on every screen of a customer's brand, that they are working
// as its owner. Owners never see it.
export function AdminActingBar() {
  const { brandId } = useIds();
  const viewer = useLoaded(() => adminApi.viewer(brandId));
  if (!viewer.value?.isAdminViewing) return null;
  return <ActingBar back={{ href: paths.adminBrand(brandId), label: adminWords.acting.back }}>{adminWords.acting.note(viewer.value.brandName)}</ActingBar>;
}
