import type { ReactNode } from "react";
import { cn } from "cn";

const GAP = { xs: "gap-1", sm: "gap-2", md: "gap-4", lg: "gap-6", xl: "gap-10" } as const;

type BoxProps = { gap?: keyof typeof GAP; className?: string; children: ReactNode };

export function Stack({ gap = "md", className, children }: BoxProps) {
  return <div className={cn("flex flex-col", GAP[gap], className)}>{children}</div>;
}

export function Row({ gap = "sm", className, children, wrap = false }: BoxProps & { wrap?: boolean }) {
  return <div className={cn("flex items-center", wrap && "flex-wrap", GAP[gap], className)}>{children}</div>;
}

export function Grid({ columns, gap = "sm", children }: { columns: 2 | 3 | 4; gap?: keyof typeof GAP; children: ReactNode }) {
  const cols = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" } as const;
  return <div className={cn("grid", cols[columns], GAP[gap])}>{children}</div>;
}

export function Surface({ children, tone = "card", className }: { children: ReactNode; tone?: "card" | "soft" | "signal"; className?: string }) {
  const tones = { card: "bg-card ring-1 ring-border", soft: "bg-muted", signal: "bg-signal-soft" } as const;
  return <div className={cn("rounded-panel p-4", tones[tone], className)}>{children}</div>;
}
