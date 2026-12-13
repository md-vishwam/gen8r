"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { adminApi } from "@/client/adminApi";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import type { AdminBrand } from "@/core/admin";
import type { Plan } from "@/core/vocabulary";
import { adminWords } from "@/copy/admin";
import { actionLabel } from "@/copy/adminActions";
import { words } from "@/copy/words";
import { WhenLoaded } from "@/screens/shared";
import {
  AdminSection,
  Button,
  Choices,
  DataTable,
  Grid,
  PieceImage,
  Stack,
  Stat,
  StatGrid,
  Text,
  toast,
} from "@/ui";
import { AdminShell } from "./AdminShell";

const copy = adminWords;

function Posts({ detail }: { detail: AdminBrand }) {
  const runs = [...new Set(detail.pieces.map((piece) => piece.runNumber))].sort(
    (a, b) => b - a,
  );
  if (runs.length === 0)
    return <Text tone="muted">{copy.brand.postsEmpty}</Text>;
  return (
    <Stack gap="lg">
      {runs.map((run) => (
        <Stack key={run} gap="sm">
          <Text role="label">{copy.brand.setTitle(run)}</Text>
          <Grid columns={4}>
            {detail.pieces
              .filter((piece) => piece.runNumber === run)
              .map((piece) => (
                <Stack key={piece.id} gap="xs">
                  <PieceImage
                    src={piece.imageUrl}
                    alt={piece.caption}
                    pendingLabel={copy.brand.pending}
                    tall={piece.kind === "story"}
                  />
                  <Text role="caption" tone="muted">
                    {copy.brand.status[piece.status] ?? piece.status}
                  </Text>
                </Stack>
              ))}
          </Grid>
        </Stack>
      ))}
    </Stack>
  );
}

function Details({
  detail,
  onPlan,
}: {
  detail: AdminBrand;
  onPlan: (plan: Plan) => void;
}) {
  const { brand } = detail;
  return (
    <>
      <StatGrid>
        <Stat
          label={copy.brand.owner}
          value={brand.ownerEmail ?? copy.brands.notKept}
          note={brand.timeZone ?? undefined}
          isText
        />
        <Stat label={copy.brand.sets} value={String(brand.sets)} />
        <Stat label={copy.brand.posted} value={String(brand.published)} />
        <Stat
          label={copy.brand.aiMonth}
          value={copy.usd(brand.aiCostMonthUsd)}
        />
      </StatGrid>
      <AdminSection title={copy.brand.plan}>
        <Choices
          label={copy.brand.plan}
          size="compact"
          value={brand.plan}
          onChange={onPlan}
          options={(["free", "paid"] as const).map((plan) => ({
            value: plan,
            label: copy.brand.plans[plan],
          }))}
        />
        <Text role="caption" tone="muted">
          {copy.brand.planNote}
        </Text>
      </AdminSection>
      <AdminSection title={copy.brand.posts}>
        <Posts detail={detail} />
      </AdminSection>
      <AdminSection title={copy.brand.accounts}>
        <DataTable
          columns={[
            { label: copy.brand.platform },
            { label: copy.brand.handle },
          ]}
          empty={copy.brand.accountsEmpty}
          rows={detail.links.map((link) => ({
            key: link.id,
            cells: [words.connect.channels[link.channel], link.handle],
          }))}
        />
      </AdminSection>
      <AdminSection title={copy.brand.help}>
        <DataTable
          columns={copy.help.columns.slice(2, 5).map((label) => ({ label }))}
          empty={copy.help.empty}
          rows={detail.help.map((request) => ({
            key: request.id,
            isQuiet: Boolean(request.answeredAt),
            cells: [
              request.note,
              request.isCallRequested ? copy.help.call : copy.none,
              copy.when(request.createdAt),
            ],
          }))}
        />
      </AdminSection>
      <AdminSection title={copy.brand.steps}>
        <DataTable
          columns={[{ label: copy.brand.what }, { label: copy.brand.when }]}
          empty={copy.brand.stepsEmpty}
          rows={detail.steps.map((step) => ({
            key: step.id,
            cells: [
              copy.steps[step.step] ?? step.step,
              copy.when(step.createdAt),
            ],
          }))}
        />
      </AdminSection>
      <AdminSection title={copy.brand.cost}>
        <DataTable
          columns={copy.costs.columns.map((label, index) => ({
            label,
            isNumber: index > 0,
          }))}
          empty={copy.brand.costEmpty}
          rows={detail.costs.map((line) => ({
            key: line.key,
            cells: [
              copy.costs.tasks[line.key] ?? line.label,
              String(line.calls),
              line.tokens.toLocaleString("en-AU"),
              copy.usd(line.costUsd),
            ],
          }))}
        />
      </AdminSection>
      <AdminSection title={copy.brand.actions}>
        <DataTable
          columns={[
            { label: copy.brand.what },
            { label: copy.brand.who },
            { label: copy.brand.when },
          ]}
          empty={copy.brand.actionsEmpty}
          rows={detail.actions.map((action) => ({
            key: action.id,
            cells: [
              actionLabel(action.action),
              action.email,
              copy.when(action.createdAt),
            ],
          }))}
        />
      </AdminSection>
    </>
  );
}

export function AdminBrandScreen() {
  const { brandId } = useParams<{ brandId: string }>();
  const state = useLoaded(() => adminApi.brand(brandId));
  const [isSaving, setSaving] = useState(false);

  async function choosePlan(plan: Plan) {
    setSaving(true);
    try {
      state.replace(await adminApi.setPlan(brandId, { plan }));
      toast.success(copy.brand.planSaved(copy.brand.plans[plan]));
    } catch {
      toast.error(words.common.errorTitle);
    } finally {
      setSaving(false);
    }
  }

  return (
    <WhenLoaded state={state}>
      {(detail) => (
        <AdminShell
          title={detail.brand.name}
          lead={
            detail.brand.websiteUrl ??
            detail.brand.oneLine ??
            detail.brand.category
          }
          back={{ href: paths.adminBrands(), label: copy.brand.back }}
          action={
            <Button
              size="touch-inline"
              disabled={isSaving}
              render={<Link href={paths.home(brandId)} />}
            >
              {copy.brand.openAsOwner}
            </Button>
          }
        >
          <Details detail={detail} onPlan={choosePlan} />
        </AdminShell>
      )}
    </WhenLoaded>
  );
}
