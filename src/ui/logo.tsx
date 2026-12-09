import { Text } from "./text";

type LogoPickProps = { src: string | null; alt: string; emptyLabel: string; actionLabel: string; onFile: (file: File) => void };

// A brand's logo at its own shape, on a soft ground so a white logo still
// shows, with a button that opens the device's file picker.
export function LogoPick({ src, alt, emptyLabel, actionLabel, onFile }: LogoPickProps) {
  return (
    <div className="flex flex-col gap-3">
      {src ? (
        <img src={src} alt={alt} className="max-h-24 max-w-48 self-start rounded-thumb bg-muted object-contain p-2" />
      ) : (
        <Text tone="muted">{emptyLabel}</Text>
      )}
      <label className="type-label flex h-11 cursor-pointer items-center self-start rounded-full border-[1.5px] border-foreground px-4 focus-within:ring-3 focus-within:ring-ring/50">
        {actionLabel}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onFile(file);
          }}
        />
      </label>
    </div>
  );
}
