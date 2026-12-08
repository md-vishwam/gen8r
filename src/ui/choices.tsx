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
  many?: readonly Value[];
};

// One-tap answers, used instead of a dropdown or a text box. With "many", each
// tap adds or removes an answer and the chips act as checkboxes.
export function Choices<Value extends string>({ label, options, value, onChange, size = "tap", many }: ChoicesProps<Value>) {
  const picked = (option: Value) => (many ? many.includes(option) : option === value);
  return (
    <div role={many ? "group" : "radiogroup"} aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const isPicked = picked(option.value);
        return (
          <button
            key={option.value}
            type="button"
            role={many ? "checkbox" : "radio"}
            aria-checked={isPicked}
            onClick={() => onChange(option.value)}
            className={cn(
              "type-label flex items-center gap-1.5 rounded-full border transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              size === "tap" ? "h-11 px-4" : "h-9 px-3",
              isPicked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground",
            )}
          >
            {isPicked && <Check className="size-4" />}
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
