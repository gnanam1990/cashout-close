import { z } from "zod";

const ref64 = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/)
  .max(64);
const currency = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .length(3);
const positiveMinor = z
  .string()
  .regex(/^[1-9][0-9]{0,17}$/)
  .max(18);
const unsignedMinor = z
  .string()
  .regex(/^(0|[1-9][0-9]{0,17})$/)
  .max(18);
const nullableUnsignedMinor = z.union([unsignedMinor, z.null()]);
const nullablePositiveMinor = z.union([positiveMinor, z.null()]);
const stellarAddress = z
  .string()
  .regex(/^G[A-Z2-7]{55}$/)
  .length(56);
const utcInstant = z
  .string()
  .max(35)
  .regex(/Z$/)
  .refine((value) => !Number.isNaN(Date.parse(value)), { message: "Invalid UTC instant" });
const revision = z.number().int().min(1).max(2147483647);
const nullableRevision = z.union([revision, z.null()]);
const classification = z.enum(["SYNTHETIC", "CUSTOMER"]);

const chainSchema = z.strictObject({
  network: z.enum(["stellar_public", "stellar_testnet"]),
  transaction_hash: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .length(64),
  operation_id: z
    .string()
    .regex(/^[1-9][0-9]{0,19}$/)
    .max(20),
  payer: stellarAddress,
  destination: stellarAddress,
  expected_usdc_atomic: positiveMinor,
});

export const approvedBatchSchema = z.strictObject({
  schema_version: z.literal(1),
  classification,
  batch_ref: ref64,
  program_ref: ref64,
  policy_version: revision,
  approved_at: utcInstant,
  currency,
  provider_id: ref64,
  expected_batch_revision: nullableRevision,
  rows: z
    .array(
      z.strictObject({
        payout_id: ref64,
        expected_provider_ref: ref64,
        approved_local_minor: positiveMinor,
        chain: chainSchema,
      }),
    )
    .min(1)
    .max(5000),
});

const cashoutRow = z
  .strictObject({
    payout_id: ref64,
    provider_ref: ref64,
    cashout_id: ref64,
    revision,
    supersedes_revision: nullableRevision,
    status: z.enum(["PAID", "PENDING", "FAILED"]),
    event_at: utcInstant,
    converted_usdc_atomic: nullablePositiveMinor,
    gross_local_minor: nullableUnsignedMinor,
    fee_local_minor: nullableUnsignedMinor,
    net_local_minor: nullableUnsignedMinor,
  })
  .superRefine((row, ctx) => {
    if (row.status === "PAID" && row.net_local_minor === null) {
      ctx.addIssue({
        code: "custom",
        path: ["net_local_minor"],
        message: "PAID cash-out requires net_local_minor",
      });
    }
    if ((row.status === "PENDING" || row.status === "FAILED") && row.net_local_minor !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["net_local_minor"],
        message: `${row.status} cash-out must not have net_local_minor`,
      });
    }
  });

export const providerCashoutsSchema = z.strictObject({
  schema_version: z.literal(1),
  classification,
  batch_ref: ref64,
  provider_id: ref64,
  currency,
  expected_batch_revision: revision,
  rows: z.array(cashoutRow).min(1).max(5000),
});

export const receiptObservationsSchema = z.strictObject({
  schema_version: z.literal(1),
  classification,
  batch_ref: ref64,
  provider_id: ref64,
  source_id: ref64,
  currency,
  expected_batch_revision: revision,
  rows: z
    .array(
      z.strictObject({
        receipt_id: ref64,
        revision,
        supersedes_revision: nullableRevision,
        payout_id: ref64,
        provider_ref: ref64,
        cashout_id: ref64,
        observed_at: utcInstant,
        net_local_minor: unsignedMinor,
        source_class: z.enum(["recipient_receipt", "independent_reviewer", "partner_statement"]),
        evidence_digest: z
          .string()
          .regex(/^[0-9a-f]{64}$/)
          .length(64),
      }),
    )
    .min(1)
    .max(5000),
});

export type ApprovedBatch = z.infer<typeof approvedBatchSchema>;
export type ProviderCashouts = z.infer<typeof providerCashoutsSchema>;
export type ReceiptObservations = z.infer<typeof receiptObservationsSchema>;

export function parseApprovedBatch(input: unknown): ApprovedBatch {
  return approvedBatchSchema.parse(input);
}

export function parseProviderCashouts(input: unknown): ProviderCashouts {
  return providerCashoutsSchema.parse(input);
}

export function parseReceiptObservations(input: unknown): ReceiptObservations {
  return receiptObservationsSchema.parse(input);
}
