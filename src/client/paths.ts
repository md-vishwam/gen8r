// Where a shared screen such as Plan or Help was opened from, so its back link
// returns there.
export type CameFrom = "home" | "settings" | "connections";

// Every in-app address, built in one place.
export const paths = {
  start: () => "/",
  signIn: (next?: string) => (next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in"),
  learn: (brandId: string) => `/b/${brandId}/learn`,
  followUps: (brandId: string) => `/b/${brandId}/questions`,
  photos: (brandId: string) => `/b/${brandId}/photos`,
  making: (brandId: string) => `/b/${brandId}/making`,
  set: (brandId: string) => `/b/${brandId}/set`,
  looks: (brandId: string, pieceId: string, from?: "home") => `/b/${brandId}/piece/${pieceId}/looks${from ? `?from=${from}` : ""}`,
  edit: (brandId: string, pieceId: string, from?: "home") => `/b/${brandId}/piece/${pieceId}/edit${from ? `?from=${from}` : ""}`,
  keep: (brandId: string) => `/b/${brandId}/keep`,
  connect: (brandId: string) => `/b/${brandId}/connect`,
  publish: (brandId: string, pieceId: string, from?: "home") => `/b/${brandId}/piece/${pieceId}/publish${from ? `?from=${from}` : ""}`,
  plan: (brandId: string, from?: CameFrom) => `/b/${brandId}/plan${from ? `?from=${from}` : ""}`,
  home: (brandId: string) => `/b/${brandId}/home`,
  help: (brandId: string, from?: CameFrom) => `/b/${brandId}/help${from ? `?from=${from}` : ""}`,
  settings: (brandId: string) => `/b/${brandId}/settings`,
  brandKit: (brandId: string) => `/b/${brandId}/brand-kit`,
  pictures: (brandId: string) => `/b/${brandId}/pictures`,
  connections: (brandId: string) => `/b/${brandId}/connections`,
  idea: (brandId: string) => `/b/${brandId}/idea`,
  admin: () => "/admin",
  adminBrands: () => "/admin/brands",
  adminBrand: (brandId: string) => `/admin/brands/${brandId}`,
  adminDeliveries: () => "/admin/deliveries",
  adminHelp: () => "/admin/help",
  adminCosts: () => "/admin/costs",
  steps: () => "/dev/steps",
  gallery: () => "/dev/gallery",
};
