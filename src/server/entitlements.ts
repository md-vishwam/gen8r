import type { Plan } from "@/core/vocabulary";

// What a plan allows, as data. Features ask here and never compare plan names.
// AI images are counted per calendar month; stock photos cost nothing to find.
const ENTITLEMENTS = {
  free: { publishesWithMark: true, runsIncluded: 1, aiImagesPerMonth: 0 },
  paid: { publishesWithMark: false, runsIncluded: Number.POSITIVE_INFINITY, aiImagesPerMonth: 60 },
} as const satisfies Record<Plan, { publishesWithMark: boolean; runsIncluded: number; aiImagesPerMonth: number }>;

export function entitlementsFor(plan: Plan) {
  return ENTITLEMENTS[plan];
}
