# Bundled flyer fonts

These TTFs are loaded explicitly by `src/flyers/templateRenderer.js` (via resvg
`fontFiles`) so the #269 flyer templates render identically on the OCI box,
which does not have them installed system-wide.

- **Instrument Serif** (Regular, Italic) — headline serif.
- **DM Sans** (400 / 500 / 700, baked as static instances from the upstream
  variable font via `fonttools varLib.instancer wght=… opsz=14`) — UI sans
  (chips, CTA, sub, facts, contact).

Both families are licensed under the **SIL Open Font License 1.1** (OFL),
which permits bundling/redistribution with the software. Sources:
- https://fonts.google.com/specimen/Instrument+Serif
- https://fonts.google.com/specimen/DM+Sans
