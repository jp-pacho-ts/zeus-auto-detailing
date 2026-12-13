import "server-only";
import { Prisma } from "@prisma/client";
import {
  PayrollAdjustSchema,
  PayrollPaidSchema,
  PayrollQuerySchema,
} from "@/lib/admin-validation";
import { floorToWholePesos, safeCentavos } from "@/lib/commission";
import { withStaffDb, type StaffTx } from "@/server/auth/db-admission";
import type {
  AdminPayrollStaffItem,
  AdminWeeklyPayroll,
} from "@/types/admin-contracts";
import {
  addDays,
  authorize,
  parse,
  type AdminOptions,
  type StaffActor,
} from "./context";
import { mutate } from "./mutation";

function read<T>(
  options: AdminOptions,
  work: (tx: StaffTx) => Promise<T>,
): Promise<T> {
  return withStaffDb("STAFF_READ", work, {
    access: "read",
    db: options.db,
    signal: options.signal,
  });
}

interface TeamRow {
  id: string;
  name: string;
  phone: string;
  role: string;
  position: string | null;
  isActive: boolean;
}

interface AdjustmentRow {
  staffId: string;
  daysAbsent: number;
  dailyRateCentavos: number;
  cashAdvanceCentavos: bigint;
  advanceNotes: string | null;
  isPaid: boolean;
  paidAt: Date | null;
}

interface CommissionEarnedRow {
  staffId: string;
  earned: bigint;
}

export async function getWeeklyPayroll(
  actor: StaffActor,
  input: unknown,
  options: AdminOptions = {},
): Promise<AdminWeeklyPayroll> {
  authorize(actor, "COMMISSION_READ");
  const { weekStart } = parse(PayrollQuerySchema, input);
  const weekEnd = addDays(weekStart, 6);

  return read(options, async (tx) => {
    // 1. All active staff, through the Team list (SECURITY DEFINER; the runtime role reads no staff phone or profile itself).
    // A failure here is an error: inside this one transaction no fallback query could run anyway (P1-71).
    const staffList = await tx.$queryRaw<TeamRow[]>`SELECT id, name, phone, role, position, "isActive" FROM admin_team_list_v2(${actor.staffId})`;

    // 2. Existing adjustments for this week (the runtime role may read this table; every write is a definer function).
    const adjustments = await tx.$queryRaw<AdjustmentRow[]>`
      SELECT "staffId", "daysAbsent", "dailyRateCentavos", "cashAdvanceCentavos", "advanceNotes", "isPaid", "paidAt"
      FROM staff_payroll_adjustments
      WHERE "weekStart" = ${weekStart}::date
    `;
    const adjMap = new Map(adjustments.map((a) => [a.staffId, a]));

    // 3. Fetch commissions earned in that Monday-Sunday week
    const commissionRows = await tx.$queryRaw<CommissionEarnedRow[]>`
      SELECT e."staffId", (COALESCE(sum(e."amountCentavos"), 0) + COALESCE(sum(adj.total), 0))::bigint AS earned
      FROM commission_entries e
      JOIN commission_accruals a ON a."bookingId" = e."bookingId"
      LEFT JOIN LATERAL (
        SELECT sum(x."amountCentavos") AS total
        FROM commission_adjustments x
        WHERE x."entryId" = e.id
      ) adj ON true
      WHERE a."completedOn" BETWEEN ${weekStart}::date AND ${weekEnd}::date
      GROUP BY e."staffId"
    `;
    const commMap = new Map(
      // The week's commission is paid in whole pesos, rounded down; the per-booking entries stay exact.
      commissionRows.map((c) => [c.staffId, floorToWholePesos(safeCentavos(c.earned))]),
    );

    // 4. Build staff payroll items
    const items: AdminPayrollStaffItem[] = staffList.map((s) => {
      const adj = adjMap.get(s.id);
      const daysAbsent = adj ? Math.max(0, Math.min(6, adj.daysAbsent)) : 0;
      const daysWorked = 6 - daysAbsent;
      const dailyRateCentavos = adj ? adj.dailyRateCentavos : 20_000;
      // Every weekly payroll amount is whole pesos, rounded down (CEO 2026-12-13), so the net payout is whole too.
      const baseSalaryCentavos = floorToWholePesos(daysWorked * dailyRateCentavos);
      const commissionEarnedCentavos = commMap.get(s.id) ?? 0;
      const grossPayCentavos = baseSalaryCentavos + commissionEarnedCentavos;
      // An advance saved before whole pesos were enforced may still hold centavos.
      const cashAdvanceCentavos = adj
        ? floorToWholePesos(safeCentavos(adj.cashAdvanceCentavos))
        : 0;
      const netPayoutCentavos = grossPayCentavos - cashAdvanceCentavos;

      return {
        staffId: s.id,
        staffName: s.name,
        phone: s.phone,
        role: s.role,
        position: s.position ?? null,
        isActive: s.isActive,
        dailyRateCentavos,
        standardDays: 6,
        daysAbsent,
        daysWorked,
        baseSalaryCentavos,
        commissionEarnedCentavos,
        grossPayCentavos,
        cashAdvanceCentavos,
        advanceNotes: adj?.advanceNotes ?? null,
        netPayoutCentavos,
        isPaid: adj?.isPaid ?? false,
        paidAt: adj?.paidAt ? adj.paidAt.toISOString() : null,
      };
    });

    // 5. Compute shop-wide totals
    const add = (a: number, b: number) => safeCentavos(BigInt(a) + BigInt(b));
    const totals = items.reduce(
      (acc, it) => ({
        totalStaff: acc.totalStaff + 1,
        totalBaseSalaryCentavos: add(
          acc.totalBaseSalaryCentavos,
          it.baseSalaryCentavos,
        ),
        totalCommissionsCentavos: add(
          acc.totalCommissionsCentavos,
          it.commissionEarnedCentavos,
        ),
        totalGrossPayCentavos: add(
          acc.totalGrossPayCentavos,
          it.grossPayCentavos,
        ),
        totalCashAdvanceCentavos: add(
          acc.totalCashAdvanceCentavos,
          it.cashAdvanceCentavos,
        ),
        totalNetPayoutCentavos: add(
          acc.totalNetPayoutCentavos,
          it.netPayoutCentavos,
        ),
        paidCount: acc.paidCount + (it.isPaid ? 1 : 0),
        unpaidCount: acc.unpaidCount + (it.isPaid ? 0 : 1),
      }),
      {
        totalStaff: 0,
        totalBaseSalaryCentavos: 0,
        totalCommissionsCentavos: 0,
        totalGrossPayCentavos: 0,
        totalCashAdvanceCentavos: 0,
        totalNetPayoutCentavos: 0,
        paidCount: 0,
        unpaidCount: 0,
      },
    );

    return {
      weekStart,
      weekEnd,
      items,
      totals,
    };
  });
}

export async function savePayrollAdjustment(
  actor: StaffActor,
  input: unknown,
  options: AdminOptions = {},
): Promise<{ ok: boolean }> {
  authorize(actor, "COMMISSION_WRITE");
  const v = parse(PayrollAdjustSchema, input);

  return mutate(options, "payroll_adjustment", async (tx) => {
    await tx.$executeRaw(Prisma.sql`
      SELECT admin_payroll_save_adjustment(
        ${actor.staffId}::text,
        ${v.staffId}::text,
        ${v.weekStart}::date,
        ${v.daysAbsent}::integer,
        ${BigInt(v.cashAdvanceCentavos)}::bigint,
        ${v.advanceNotes ?? null}::text
      )
    `);
    return { ok: true };
  });
}

export async function setPayrollPaid(
  actor: StaffActor,
  input: unknown,
  options: AdminOptions = {},
): Promise<{ ok: boolean }> {
  authorize(actor, "COMMISSION_WRITE");
  const v = parse(PayrollPaidSchema, input);

  return mutate(options, "payroll_paid", async (tx) => {
    await tx.$executeRaw(Prisma.sql`
      SELECT admin_payroll_set_paid(
        ${actor.staffId}::text,
        ${v.staffId}::text,
        ${v.weekStart}::date,
        ${v.isPaid}::boolean
      )
    `);
    return { ok: true };
  });
}
