// The typed boundary of the carried overlay renderer. Callers see only this.
export type OverlayPosition = "top" | "middle" | "bottom";

export declare const OVERLAY_POSITIONS: readonly OverlayPosition[];

export declare function renderPostOverlay(input: {
  heroSource: Buffer;
  headline: string;
  subline?: string;
  position?: OverlayPosition;
  fontColor?: string | null;
}): Promise<{ pngBuffer: Buffer; width: number; height: number }>;
