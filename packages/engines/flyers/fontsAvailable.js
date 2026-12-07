/**
 * Single source of truth for OCI-installed fonts.
 *
 * A name here with no file on the box is the bug (#68 / #109): resvg silently
 * falls back to system sans and nobody is told. The reverse is FINE and
 * deliberate — `scripts/install-fonts-oci.sh` installs apt packages this list
 * does not name (monospace and the Arial/Times metric clones), and they are
 * dependencies of other packages. Do not "restore the sync" by re-adding them.
 *
 * The list intentionally uses human-readable display names (e.g.
 * "Playfair Display", not "playfair-display") so they can be shown verbatim
 * in the `<select>` dropdown on the brand portal Settings page. resvg /
 * fontconfig matches case-insensitively against the family name in the TTF.
 *
 * Split by PROVENANCE so the sync above is CHECKABLE: the Google half maps 1:1
 * onto the install script's slugs (`googleFontSlug`, asserted both ways by the
 * contracts tier); the apt half only the box can confirm, so `fontRegistry.js`
 * drops any name with no file at boot (#564).
 *
 * Used by:
 *  - `GET /api/fonts` (font picker dropdown — narrowed to what resolves here)
 *  - `PUT /api/brands/:slug/branding` (validator for fonts.headline / fonts.body)
 *  - `src/flyers/fontRegistry.js` (family → TTF path, for the renderer)
 */
// An apt family added here must ALSO be on Google Fonts: the Brand Kit previews
// every offered name via css2, and one unknown name 400s a whole chunk of 8.
export const APT_FONT_FAMILIES = [
  'Roboto',
  'Open Sans',
  'Lato',
  'Noto Sans',
  'Noto Serif',
  'Ubuntu',
  'Cantarell',
];

/** Downloaded by `scripts/install-fonts-oci.sh` into /usr/share/fonts/truetype/google. */
export const GOOGLE_FONT_FAMILIES = [
  'Playfair Display',
  'DM Sans',
  'Cormorant Garamond',
  'Montserrat',
  'Poppins',
  'Inter',
  'Raleway',
  'Oswald',
  'Quicksand',
  'Work Sans',
  'Karla',
  'Merriweather',
  'Libre Franklin',
  'Source Sans Pro',
  'Nunito',
  'PT Sans',
  'PT Serif',
  'Crimson Text',
  'Fjalla One',
  'Josefin Sans',
  'Bebas Neue',
  'Rubik',
  'Archivo',
  'Space Grotesk',
  'Manrope',
  'Outfit',
  'Plus Jakarta Sans',
  'Instrument Serif',
  'Cardo',
  'Spectral',
];

export const FONTS_AVAILABLE = [...APT_FONT_FAMILIES, ...GOOGLE_FONT_FAMILIES];

/** Display name → the install script's slug and file prefix ("PT Serif" → "pt-serif"). */
export const googleFontSlug = (name) => String(name || '').trim().toLowerCase().replace(/\s+/g, '-');

/**
 * Case-insensitive check — fontconfig matches by family name without case,
 * and customers may type "DM Sans" or "dm sans" or "DM SANS". Returns the
 * canonical display name from FONTS_AVAILABLE when matched, or null.
 */
export function findFont(name) {
  if (!name || typeof name !== 'string') return null;
  const lower = name.trim().toLowerCase();
  if (!lower) return null;
  return FONTS_AVAILABLE.find((f) => f.toLowerCase() === lower) || null;
}
