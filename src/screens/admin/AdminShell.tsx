"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { paths } from "@/client/paths";
import { adminWords } from "@/copy/admin";
import { AdminFrame } from "@/ui";

const copy = adminWords;

// The frame every admin page sits in, with the section it belongs to lit.
export function AdminShell({
  title,
  lead,
  back,
  action,
  children,
}: {
  title: string;
  lead?: string;
  back?: { href: string; label: string };
  action?: ReactNode;
  children: ReactNode;
}) {
  const path = usePathname();
  const nav = [
    {
      href: paths.admin(),
      label: copy.nav.home,
      isCurrent: path === paths.admin(),
    },
    {
      href: paths.adminBrands(),
      label: copy.nav.brands,
      isCurrent: path.startsWith(paths.adminBrands()),
    },
    {
      href: paths.adminDeliveries(),
      label: copy.nav.deliveries,
      isCurrent: path.startsWith(paths.adminDeliveries()),
    },
    {
      href: paths.adminHelp(),
      label: copy.nav.help,
      isCurrent: path.startsWith(paths.adminHelp()),
    },
    {
      href: paths.adminCosts(),
      label: copy.nav.costs,
      isCurrent: path.startsWith(paths.adminCosts()),
    },
  ];
  return (
    <AdminFrame
      badge={copy.badge}
      nav={nav}
      title={title}
      lead={lead}
      back={back}
      action={action}
    >
      {children}
    </AdminFrame>
  );
}
