import type { Plan } from "@/core/vocabulary";

// What a plan allows, as data. Features ask here and never compare plan names.
const ENTITLEMENTS = {
  free: { publishesWithMark: true, weeksIncluded: 1 },
  paid: { publishesWithMark: false, weeksIncluded: Number.POSITIVE_INFINITY },
} as const satisfies Record<Plan, { publishesWithMark: boolean; weeksIncluded: number }>;

export function entitlementsFor(plan: Plan) {
  return ENTITLEMENTS[plan];
}
