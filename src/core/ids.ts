import { randomBytes } from "node:crypto";

// Prefixed ids read at a glance in logs and URLs, and sort by creation time.
const PREFIXES = {
  account: "acc",
  brand: "brd",
  photo: "pho",
  piece: "pce",
  look: "lok",
  channel: "chn",
  delivery: "dlv",
  render: "rnd",
  run: "run",
  stepEvent: "stp",
  helpRequest: "hlp",
  aiCall: "aic",
  adminAction: "adm",
} as const;

export type IdKind = keyof typeof PREFIXES;

export function newId(kind: IdKind): string {
  const time = Date.now().toString(36).padStart(9, "0");
  const noise = randomBytes(6).toString("hex");
  return `${PREFIXES[kind]}_${time}${noise}`;
}
