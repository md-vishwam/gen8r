"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { cn } from "cn";

type Tab<Value extends string> = { value: Value; label: string; count: number };

type CountTabsProps<Value extends string> = {
  label: string;
  tabs: readonly Tab<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  children: ReactNode;
};

// Tabs that each show how many posts sit behind them, so the part that needs
// you is plain at a glance. One panel shows at a time.
export function CountTabs<Value extends string>({ label, tabs, value, onChange, children }: CountTabsProps<Value>) {
  return (
    <Tabs.Root value={value} onValueChange={(next) => onChange(next as Value)} className="flex flex-col gap-5">
      <Tabs.List aria-label={label} className="grid grid-cols-3 gap-2">
        {tabs.map((tab) => (
          <Tabs.Tab
            key={tab.value}
            value={tab.value}
            className={cn(
              "flex min-h-20 flex-col items-start justify-between gap-1 rounded-2xl border px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              "border-input bg-card text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground",
            )}
          >
            <span className="type-title tabular-nums">{tab.count}</span>
            <span className="type-caption text-balance">{tab.label}</span>
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <Tabs.Panel value={value} className="outline-none">
        {children}
      </Tabs.Panel>
    </Tabs.Root>
  );
}
