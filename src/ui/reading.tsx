// A page being read: the address the owner gave, and a soft band passing down
// its lines. Decorative only; the words beside it say what is happening.

const LINE_WIDTHS = ["48%", "92%", "84%", "96%", "62%", "88%", "74%", "40%"];

export function PageBeingRead({ address }: { address: string }) {
  return (
    <div aria-hidden="true" className="relative overflow-hidden rounded-panel border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <span className="size-2 rounded-full bg-muted" />
        <span className="size-2 rounded-full bg-muted" />
        <span className="size-2 rounded-full bg-muted" />
        <span className="ml-1 truncate font-mono text-xs text-muted-foreground">{address}</span>
      </div>
      <div className="flex flex-col gap-3 px-4 py-5">
        {LINE_WIDTHS.map((width, index) => (
          <span key={index} className={index === 0 ? "h-4 rounded-full bg-muted" : "h-2.5 rounded-full bg-muted"} style={{ width }} />
        ))}
      </div>
      <span className="pointer-events-none absolute inset-x-0 top-10 h-16 bg-gradient-to-b from-transparent via-signal-soft to-transparent animate-[page-read_2.8s_ease-in-out_infinite] motion-reduce:hidden" />
    </div>
  );
}
