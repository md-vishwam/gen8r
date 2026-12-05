import type { ElementType, ReactNode } from "react";
import { cn } from "cn";

// The only way a screen sets type. A role carries family, size, weight and
// line height together, so two screens cannot drift apart.
const ROLE = {
  display: "type-display",
  title: "type-title",
  heading: "type-heading",
  body: "type-body",
  label: "type-label",
  caption: "type-caption",
  eyebrow: "type-eyebrow",
} as const;

const TONE = {
  default: "text-foreground",
  muted: "text-muted-foreground",
  signal: "text-signal",
  positive: "text-positive",
  caution: "text-caution",
  danger: "text-destructive",
  inverse: "text-primary-foreground",
} as const;

type TextProps = {
  role?: keyof typeof ROLE;
  tone?: keyof typeof TONE;
  as?: ElementType;
  align?: "start" | "center";
  clamp?: 2 | 3;
  className?: string;
  children: ReactNode;
};

export function Text({ role = "body", tone = "default", as: Tag = "p", align = "start", clamp, className, children }: TextProps) {
  return (
    <Tag
      className={cn(
        ROLE[role],
        TONE[tone],
        align === "center" && "text-center",
        clamp === 2 && "line-clamp-2",
        clamp === 3 && "line-clamp-3",
        "text-pretty",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
