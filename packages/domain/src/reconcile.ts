export interface ReconcileInput {
  approvedMinor: bigint;
  convertedUsdcAtomic: bigint | null;
  benchmarkRate: string | null;
  grossMinor: bigint | null;
  feeMinor: bigint | null;
  netMinor: bigint | null;
  settlementVerified: boolean;
  deliveryState:
    | "unobserved"
    | "provider_pending"
    | "provider_failed"
    | "provider_reported"
    | "corroborated"
    | "conflicting";
  evidenceConflict: boolean;
  residualToleranceMinor: bigint;
  maxApprovalGapMinor: bigint;
  fiatScale?: number;
  assetScale?: number;
}

export interface ReconcileOutput {
  benchmarkMinor: bigint | null;
  approvalToBenchmarkMinor: bigint | null;
  benchmarkToGrossMinor: bigint | null;
  residualMinor: bigint | null;
  approvalGapMinor: bigint | null;
  reasons: string[];
}

function decimalParts(value: string) {
  if (!/^-?[0-9]+(\.[0-9]+)?$/.test(value)) throw new Error("Invalid decimal rate");
  const negative = value.startsWith("-");
  const clean = negative ? value.slice(1) : value;
  const [whole, fraction = ""] = clean.split(".");
  return { negative, numerator: BigInt(`${whole}${fraction}`), scale: BigInt(fraction.length) };
}

function divRoundTiesAway(numerator: bigint, denominator: bigint) {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}

export function marketValueMinor(usdcAtomic: bigint, rate: string, fiatScale = 2, assetScale = 7) {
  if (usdcAtomic < 0n) throw new Error("USDC amount must be unsigned");
  if (!Number.isInteger(fiatScale) || fiatScale < 0 || fiatScale > 8)
    throw new Error("Unsupported fiat scale");
  if (!Number.isInteger(assetScale) || assetScale < 0 || assetScale > 12)
    throw new Error("Unsupported asset scale");
  const parts = decimalParts(rate);
  if (parts.negative || parts.numerator <= 0n) throw new Error("Rate must be positive");
  const numerator = usdcAtomic * parts.numerator * 10n ** BigInt(fiatScale);
  const denominator = 10n ** BigInt(assetScale) * 10n ** parts.scale;
  return divRoundTiesAway(numerator, denominator);
}

function sub(a: bigint | null, b: bigint | null) {
  return a === null || b === null ? null : a - b;
}

export function reconcileRow(input: ReconcileInput): ReconcileOutput {
  const benchmarkMinor =
    input.settlementVerified && input.convertedUsdcAtomic !== null && input.benchmarkRate !== null
      ? marketValueMinor(
          input.convertedUsdcAtomic,
          input.benchmarkRate,
          input.fiatScale ?? 2,
          input.assetScale ?? 7,
        )
      : null;
  const approvalToBenchmarkMinor = sub(input.approvedMinor, benchmarkMinor);
  const benchmarkToGrossMinor = sub(benchmarkMinor, input.grossMinor);
  const residualMinor =
    input.grossMinor !== null && input.feeMinor !== null && input.netMinor !== null
      ? input.grossMinor - input.feeMinor - input.netMinor
      : null;
  const approvalGapMinor = sub(input.approvedMinor, input.netMinor);
  const reasons: string[] = [];
  if (!input.settlementVerified) reasons.push("SETTLEMENT_UNVERIFIED");
  if (input.deliveryState === "unobserved") reasons.push("CASHOUT_UNOBSERVED");
  if (input.deliveryState === "provider_pending") reasons.push("PROVIDER_PENDING");
  if (input.deliveryState === "provider_failed") reasons.push("PROVIDER_FAILED");
  if (input.benchmarkRate === null && input.convertedUsdcAtomic !== null)
    reasons.push("BENCHMARK_UNAVAILABLE");
  if (input.evidenceConflict) reasons.push("CONFLICTING_EVIDENCE");
  if (residualMinor !== null && residualMinor > input.residualToleranceMinor)
    reasons.push("RESIDUAL_OVER_TOLERANCE");
  if (approvalGapMinor !== null && approvalGapMinor > input.maxApprovalGapMinor)
    reasons.push("APPROVAL_GAP_OVER_TOLERANCE");
  return {
    benchmarkMinor,
    approvalToBenchmarkMinor,
    benchmarkToGrossMinor,
    residualMinor,
    approvalGapMinor,
    reasons,
  };
}
