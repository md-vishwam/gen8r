import Link from "next/link";
import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Text } from "./text";

// A form field always shows an example, so nobody has to guess what to type.
type FieldProps = { label: string; example: string; error?: string | null; htmlFor: string; children: ReactNode };

export function Field({ label, example, error, htmlFor, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="type-label">
        {label}
      </label>
      {children}
      {error ? (
        <Text role="caption" tone="danger">
          {error}
        </Text>
      ) : (
        <Text role="caption" tone="muted">
          {example}
        </Text>
      )}
    </div>
  );
}

const CONTROL = "h-14.5 rounded-panel border-transparent bg-muted px-4 text-base font-medium md:text-base";

// Looks like the field it leads to: one tap opens the screen where the
// customer writes, with room for the keyboard.
export function AskLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(CONTROL, "flex items-center justify-between gap-3 text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50")}>
      <span className="truncate">{children}</span>
      <Plus className="size-5 shrink-0 text-foreground" />
    </Link>
  );
}

export function TextInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return <Input className={cn(CONTROL, className)} {...props} />;
}

export function TextArea({ className, ...props }: React.ComponentProps<typeof Textarea>) {
  return <Textarea className={cn("min-h-28 rounded-panel border-transparent bg-muted px-4 py-3 text-base font-medium md:text-base", className)} {...props} />;
}
