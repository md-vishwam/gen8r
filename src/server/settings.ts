// Settings read from the environment, each in one place.

const LOCAL_ADDRESS = "http://localhost:3000";

// Links in emails are built from this, never from the request, so a forged
// Host header cannot point a sign-in link at someone else's site.
export function appUrl(): string {
  const configured = process.env.APP_URL?.replace(/\/+$/, "");
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") throw new Error("APP_URL must be set in production");
  return LOCAL_ADDRESS;
}

export function isSecureSite(): boolean {
  return appUrl().startsWith("https://");
}

// The Mock panel and the step log change how the app behaves, so a deployed
// copy shows them only when asked to.
export function devToolsOn(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.GEN8R_DEV_TOOLS === "on";
}
