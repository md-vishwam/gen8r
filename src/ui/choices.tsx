"use client";

import { useId } from "react";
import { Check, Palette } from "lucide-react";
import { cn } from "cn";
import { Switch } from "@/components/ui/switch";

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

// A colour of the owner's own choosing. The device's own picker opens from a
// chip that shows the colour and its code, so it reads as a button, not as
// one more swatch.
export function ColourPick({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (color: string) => void }) {
  return (
    <label htmlFor={id} className="type-label relative flex h-11 cursor-pointer items-center gap-2 rounded-full border border-input bg-card pr-4 pl-1.5 focus-within:ring-3 focus-within:ring-ring/50">
      <span className="size-8 rounded-full border border-input" style={{ backgroundColor: value }} />
      <Palette className="size-4" />
      {label}
      <span className="text-muted-foreground">{value.toUpperCase()}</span>
      <input id={id} type="color" value={value} onChange={(event) => onChange(event.target.value.toUpperCase())} className="absolute inset-0 size-full cursor-pointer opacity-0" />
    </label>
  );
}

// One thing the owner turns on or off, with a line saying what it does. The
// whole row is the label, so a tap anywhere on it flips the switch.
export function ToggleRow({ title, note, checked, onChange }: { title: string; note: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex min-h-16 items-center justify-between gap-3 rounded-panel bg-muted px-4 py-3">
      <label htmlFor={id} className="flex flex-1 cursor-pointer flex-col">
        <span className="type-label">{title}</span>
        <span className="type-caption text-muted-foreground">{note}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
