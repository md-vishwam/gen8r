import type { ReactNode } from "react";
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

export function TextInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return <Input className={cn(CONTROL, className)} {...props} />;
}

export function TextArea({ className, ...props }: React.ComponentProps<typeof Textarea>) {
  return <Textarea className={cn("min-h-28 rounded-panel border-transparent bg-muted px-4 py-3 text-base font-medium md:text-base", className)} {...props} />;
}
