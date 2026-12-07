"use client";

import { Check } from "lucide-react";
import { cn } from "cn";

type Option<Value extends string> = { value: Value; label: string };

type ChoicesProps<Value extends string> = {
  label: string;
  options: readonly Option<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
  size?: "tap" | "compact";
};

// One-tap answers. Used wherever a question has a short list of answers,
// instead of a dropdown or a text box.
export function Choices<Value extends string>({ label, options, value, onChange, size = "tap" }: ChoicesProps<Value>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const picked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={picked}
            onClick={() => onChange(option.value)}
            className={cn(
              "type-label flex items-center gap-1.5 rounded-full border transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              size === "tap" ? "h-11 px-4" : "h-9 px-3",
              picked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground",
            )}
          >
            {picked && <Check className="size-4" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Swatches({ label, colors, value, onChange }: { label: string; colors: string[]; value: string; onChange: (color: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-3">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={color === value}
          aria-label={color}
          onClick={() => onChange(color)}
          className={cn("size-11 rounded-full outline-none ring-offset-2 ring-offset-background focus-visible:ring-3 focus-visible:ring-ring/50", color === value && "ring-2 ring-foreground")}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}
