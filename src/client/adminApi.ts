import type { AdminBrand, AdminBrandItem, AdminCosts, AdminDeliveries, AdminHelp, AdminOverview, AdminPlanInput, MeRecord, ViewerRecord } from "@/core/admin";
import { call, send } from "./api";

// The admin pages' door to the server, kept apart from the owner's app.
export const adminApi = {
  me: () => call<MeRecord>("/me"),
  viewer: (brandId: string) => call<ViewerRecord>(`/brands/${brandId}/viewer`),
  overview: () => call<AdminOverview>("/admin/overview"),
  brands: () => call<AdminBrandItem[]>("/admin/brands"),
  brand: (brandId: string) => call<AdminBrand>(`/admin/brands/${brandId}`),
  setPlan: (brandId: string, input: AdminPlanInput) => send<AdminBrand>("PATCH", `/admin/brands/${brandId}/plan`, input),
  deliveries: () => call<AdminDeliveries>("/admin/deliveries"),
  retry: (deliveryId: string) => send<AdminDeliveries>("POST", `/admin/deliveries/${deliveryId}/retry`),
  help: () => call<AdminHelp[]>("/admin/help"),
  helpDone: (helpRequestId: string) => send<AdminHelp[]>("POST", `/admin/help/${helpRequestId}/done`),
  costs: () => call<AdminCosts>("/admin/costs"),
};
