import type { Plan } from "@/core/vocabulary";

// What a plan allows, as data. Features ask here and never compare plan names.
const ENTITLEMENTS = {
  free: { publishesWithMark: true, runsIncluded: 1 },
  paid: { publishesWithMark: false, runsIncluded: Number.POSITIVE_INFINITY },
} as const satisfies Record<Plan, { publishesWithMark: boolean; runsIncluded: number }>;

export function entitlementsFor(plan: Plan) {
  return ENTITLEMENTS[plan];
}
