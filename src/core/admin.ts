import { z } from "zod";
import type { ChannelRecord, FunnelRecord, PieceRecord, StepEventRecord, Wire } from "./contracts";
import { PLANS, type Channel, type DeliveryStatus, type PieceKind, type Plan } from "./vocabulary";

// What the admin pages show. Gen8r's own people read these; owners never do.

export type AdminOverviewRecord = {
  brands: number;
  kept: number;
  paid: number;
  setsMade: number;
  postsPublished: number;
  failedThisWeek: number;
  openHelp: number;
  aiCostWeekUsd: number;
  aiCostMonthUsd: number;
  funnel: FunnelRecord;
};

export type AdminBrandRow = {
  id: string;
  name: string;
  category: string;
  ownerEmail: string | null;
  plan: Plan;
  createdAt: Date;
  lastActiveAt: Date | null;
  lastStep: string | null;
  sets: number;
  published: number;
  channels: Channel[];
  openHelp: number;
  aiCostMonthUsd: number;
};

export type AdminHelpRecord = {
  id: string;
  brandId: string;
  brandName: string;
  ownerEmail: string | null;
  note: string;
  isCallRequested: boolean;
  createdAt: Date;
  answeredAt: Date | null;
};

export type CostLine = { key: string; label: string; calls: number; tokens: number; costUsd: number };

export type AdminBrandRecord = {
  brand: AdminBrandRow & { websiteUrl: string | null; oneLine: string | null; timeZone: string | null };
  steps: StepEventRecord[];
  links: ChannelRecord[];
  pieces: PieceRecord[];
  help: AdminHelpRecord[];
  costs: CostLine[];
  actions: { id: string; action: string; email: string; createdAt: Date }[];
};

export type AdminDeliveryRecord = {
  id: string;
  brandId: string;
  brandName: string;
  pieceId: string;
  kind: PieceKind;
  channel: Channel;
  status: DeliveryStatus;
  rejectReason: string | null;
  permalink: string | null;
  createdAt: Date;
  canRetry: boolean;
};

export type AdminDueRecord = { pieceId: string; brandId: string; brandName: string; kind: PieceKind; goesOutAt: Date };
export type AdminDeliveriesRecord = { due: AdminDueRecord[]; recent: AdminDeliveryRecord[] };

export type AdminCostsRecord = { monthUsd: number; byDay: { day: string; costUsd: number }[]; byBrand: CostLine[]; byTask: CostLine[]; byModel: CostLine[] };

export const adminPlanInput = z.object({ plan: z.enum(PLANS) });
export type AdminPlanInput = z.infer<typeof adminPlanInput>;

export type MeRecord = { email: string | null; isAdmin: boolean };
export type ViewerRecord = { isAdminViewing: boolean; brandName: string };

export type AdminOverview = Wire<AdminOverviewRecord>;
export type AdminBrandItem = Wire<AdminBrandRow>;
export type AdminBrand = Wire<AdminBrandRecord>;
export type AdminDeliveries = Wire<AdminDeliveriesRecord>;
export type AdminHelp = Wire<AdminHelpRecord>;
export type AdminCosts = Wire<AdminCostsRecord>;
