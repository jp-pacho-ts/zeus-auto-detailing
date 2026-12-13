import "server-only";
import { Prisma } from "@prisma/client";
import { withStaffDb, type StaffTx } from "@/server/auth/db-admission";
import { authorize, parse, type AdminOptions, type StaffActor } from "./context";
import { AdminServiceError } from "./errors";
import {
  AdminIdSchema,
  ServiceCreateSchema,
  ServiceUpdateSchema,
} from "@/lib/admin-validation";
import { percentToBasisPoints } from "@/lib/commission";
import type {
  AdminServiceList,
} from "@/types/admin-contracts";

// Same transaction as the create or update: the L and XL pick-up prices (NULL means pick-ups pay the normal price).
const setPickupPrices = (tx: StaffTx, actor: StaffActor, serviceId: string, offers: { sizeCode: string; pickupPriceCentavos: number | null }[]) =>
  tx.$executeRawUnsafe("SELECT admin_service_set_pickup_prices($1, $2, $3::jsonb)", actor.staffId, serviceId,
    JSON.stringify(offers.map((o) => ({ sizeCode: o.sizeCode, pickupPriceCentavos: o.pickupPriceCentavos }))));

const setExpenseDeduction = async (tx: StaffTx, actor: StaffActor, serviceId: string, amount: number | undefined) => {
  if (amount === undefined) return;
  await tx.$executeRawUnsafe("SELECT admin_service_set_expense_deduction($1, $2, $3::integer)", actor.staffId, serviceId, amount);
};

// A missing set leaves the saved vehicle overrides in place for older clients.
const setSizeDeductions = async (tx: StaffTx, actor: StaffActor, serviceId: string, values: AdminServiceList["services"][number]["sizeDeductions"]) => {
  if (values === undefined) return;
  await tx.$executeRaw`SELECT public.admin_service_set_size_deductions(${actor.staffId}, ${serviceId}, ${JSON.stringify(values)}::jsonb)`;
};

// Same transaction: the per-size commission. Left alone when the request does not mention it.
const setSizeCommissions = async (tx: StaffTx, actor: StaffActor, serviceId: string,
  input: { commissionMode?: "SIZE_PERCENT" | "SIZE_FIXED" | null; sizeCommissions?: { sizeCode: string; rateBp?: number | null; fixedCentavos?: number | null }[] }) => {
  if (input.commissionMode === undefined) return;
  await tx.$executeRawUnsafe("SELECT admin_service_set_size_commissions($1, $2, $3, $4::jsonb)", actor.staffId, serviceId, input.commissionMode,
    JSON.stringify(input.sizeCommissions ?? []));
};

export async function listAdminServices(
  actor: StaffActor,
  options: AdminOptions = {},
): Promise<AdminServiceList> {
  authorize(actor, "SETTINGS_READ");
  return withStaffDb(
    "STAFF_READ",
    async (tx: StaffTx) => {
      const rows = await tx.$queryRaw<{ admin_service_list: AdminServiceList }[]>`
        SELECT admin_service_list(${actor.staffId})
      `;
      const result = rows[0]?.admin_service_list ?? { services: [], vehicleCategories: [] };
      if (!result.services.length) return result;
      const settings = await tx.$queryRaw<{ id: string; sizeDeductions: AdminServiceList["services"][number]["sizeDeductions"] }[]>`
        SELECT id, "sizeDeductions" FROM public.services
        WHERE id IN (${Prisma.join(result.services.map((service) => service.id))})
      `;
      const byId = new Map(settings.map((row) => [row.id, row.sizeDeductions]));
      return { ...result, services: result.services.map((service) => ({ ...service, sizeDeductions: byId.get(service.id) })) };
    },
    { access: "read", db: options.db, signal: options.signal },
  );
}

export async function updateAdminService(
  actor: StaffActor,
  rawServiceId: unknown,
  rawInput: unknown,
  options: AdminOptions = {},
): Promise<{ ok: true; serviceId: string }> {
  authorize(actor, "SETTINGS_WRITE");
  const serviceId = parse(AdminIdSchema, rawServiceId);
  const input = parse(ServiceUpdateSchema, rawInput);
  const commissionBp =
    input.commissionRatePercent !== undefined && input.commissionRatePercent !== null
      ? percentToBasisPoints(input.commissionRatePercent)
      : null;

  return withStaffDb(
    "STAFF_MUTATION",
    async (tx: StaffTx) => {
      try {
        await tx.$executeRawUnsafe(
          "SELECT admin_service_update($1, $2, $3, $4, $5, $6::jsonb, $7::integer)",
          actor.staffId,
          serviceId,
          input.name,
          input.description ?? null,
          input.category,
          JSON.stringify(input.offers),
          commissionBp,
        );
        await setPickupPrices(tx, actor, serviceId, input.offers);
        await setSizeCommissions(tx, actor, serviceId, input);
        await setExpenseDeduction(tx, actor, serviceId, input.expenseDeductionCentavos);
        await setSizeDeductions(tx, actor, serviceId, input.sizeDeductions);
        // Same transaction; left alone when the request does not mention it (20261130000000).
        if (input.longDescription !== undefined)
          await tx.$executeRaw`SELECT admin_service_set_long_description(${actor.staffId}, ${serviceId}, ${input.longDescription})`;
        if (input.durationLabel !== undefined)
          await tx.$executeRaw`SELECT admin_service_set_duration_label(${actor.staffId}, ${serviceId}, ${input.durationLabel})`;
        return { ok: true, serviceId };
      } catch (error) {
        const text = error instanceof Error ? error.message : "";
        if (text.includes("ZT004")) throw new AdminServiceError("FORBIDDEN");
        throw error;
      }
    },
    { access: "write", db: options.db, signal: options.signal },
  );
}

export async function createAdminService(
  actor: StaffActor,
  rawInput: unknown,
  options: AdminOptions = {},
): Promise<{ ok: true; serviceId: string }> {
  authorize(actor, "SETTINGS_WRITE");
  const input = parse(ServiceCreateSchema, rawInput);
  const commissionBp =
    input.commissionRatePercent !== undefined && input.commissionRatePercent !== null
      ? percentToBasisPoints(input.commissionRatePercent)
      : null;

  return withStaffDb(
    "STAFF_MUTATION",
    async (tx: StaffTx) => {
      try {
        const rows = await tx.$queryRaw<{ admin_service_create: string }[]>`
          SELECT admin_service_create(
            ${actor.staffId},
            ${input.name},
            ${input.description ?? null},
            ${input.category},
            ${input.type},
            ${input.unit},
            ${JSON.stringify(input.offers)}::jsonb,
            ${commissionBp}::integer
          )
        `;
        const serviceId = rows[0]?.admin_service_create;
        if (!serviceId) throw new AdminServiceError("INTERNAL_ERROR", "Failed to create service");
        await setPickupPrices(tx, actor, serviceId, input.offers);
        await setSizeCommissions(tx, actor, serviceId, input);
        await setExpenseDeduction(tx, actor, serviceId, input.expenseDeductionCentavos ?? 0);
        await setSizeDeductions(tx, actor, serviceId, input.sizeDeductions);
        return { ok: true, serviceId };
      } catch (error) {
        const text = error instanceof Error ? error.message : "";
        if (text.includes("ZT004")) throw new AdminServiceError("FORBIDDEN");
        throw error;
      }
    },
    { access: "write", db: options.db, signal: options.signal },
  );
}

export async function toggleAdminService(
  actor: StaffActor,
  rawServiceId: unknown,
  active: boolean,
  options: AdminOptions = {},
): Promise<{ ok: true }> {
  authorize(actor, "SETTINGS_WRITE");
  const serviceId = parse(AdminIdSchema, rawServiceId);

  return withStaffDb(
    "STAFF_MUTATION",
    async (tx: StaffTx) => {
      try {
        await tx.$executeRawUnsafe(
          "SELECT admin_service_toggle_active($1, $2, $3::boolean)",
          actor.staffId,
          serviceId,
          active,
        );
        return { ok: true };
      } catch (error) {
        const text = error instanceof Error ? error.message : "";
        if (text.includes("ZT004")) throw new AdminServiceError("FORBIDDEN");
        throw error;
      }
    },
    { access: "write", db: options.db, signal: options.signal },
  );
}

// Prisma messages can contain minified source excerpts, including unrelated error
// codes. Only the structured database SQLSTATE identifies the actual failure.
export function serviceDeleteFailure(error: unknown): AdminServiceError | null {
  const code = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2010"
    ? error.meta?.code : null;
  if (code === "ZT004") return new AdminServiceError("FORBIDDEN");
  if (code === "ZT001") return new AdminServiceError("NOT_FOUND", "This service has already been deleted. Refresh the list.");
  if (code === "ZT003") return new AdminServiceError("NOT_ALLOWED", "This service has bookings or other linked records. Deactivate it instead to keep that history.");
  if (code === "ZT006") return new AdminServiceError("VALIDATION_ERROR");
  return null;
}

export async function deleteAdminService(
  actor: StaffActor,
  rawServiceId: unknown,
  options: AdminOptions = {},
): Promise<{ ok: true }> {
  authorize(actor, "SETTINGS_WRITE");
  const serviceId = parse(AdminIdSchema, rawServiceId);
  return withStaffDb("STAFF_MUTATION", async (tx: StaffTx) => {
    try {
      await tx.$executeRawUnsafe("SELECT admin_service_delete($1, $2)", actor.staffId, serviceId);
      return { ok: true };
    } catch (error) {
      throw serviceDeleteFailure(error) ?? error;
    }
  }, { access: "write", db: options.db, signal: options.signal });
}
