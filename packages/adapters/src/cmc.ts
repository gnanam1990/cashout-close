/* eslint-disable @typescript-eslint/no-explicit-any */
export interface NormalizedBenchmark {
  status: "usable" | "unusable";
  reason: string | null;
  rate: string | null;
  baseAt: string | null;
  quoteAt: string | null;
  creditCount: number | null;
}

function isoSeconds(value: string) {
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) throw new Error("Invalid timestamp");
  return Math.floor(ms / 1000);
}

export function normalizeCmcConversion(
  body: any,
  input: { assetId: number; currency: string; targetAt: string; maxOffsetSeconds: number },
): NormalizedBenchmark {
  const status = body?.status;
  const data = body?.data;
  const quote = data?.quote?.[input.currency];
  const errorCode = Number(status?.error_code ?? 1);
  if (errorCode !== 0 || !data || !quote)
    return {
      status: "unusable",
      reason: "PROVIDER_ERROR",
      rate: null,
      baseAt: null,
      quoteAt: null,
      creditCount: status?.credit_count ?? null,
    };
  if (Number(data.id) !== input.assetId)
    return {
      status: "unusable",
      reason: "ASSET_MISMATCH",
      rate: null,
      baseAt: data.last_updated ?? null,
      quoteAt: quote.last_updated ?? null,
      creditCount: status?.credit_count ?? null,
    };
  const rateNumber = quote.price;
  if (typeof rateNumber !== "number" || !Number.isFinite(rateNumber) || rateNumber <= 0)
    return {
      status: "unusable",
      reason: "RATE_UNAVAILABLE",
      rate: null,
      baseAt: data.last_updated ?? null,
      quoteAt: quote.last_updated ?? null,
      creditCount: status?.credit_count ?? null,
    };
  const target = isoSeconds(input.targetAt);
  const baseAtSeconds = isoSeconds(data.last_updated);
  const quoteAtSeconds = isoSeconds(quote.last_updated);
  const offset = Math.max(Math.abs(baseAtSeconds - target), Math.abs(quoteAtSeconds - target));
  const baseAt = new Date(baseAtSeconds * 1000).toISOString();
  const quoteAt = new Date(quoteAtSeconds * 1000).toISOString();
  if (offset > input.maxOffsetSeconds)
    return {
      status: "unusable",
      reason: "QUOTE_STALE",
      rate: String(rateNumber),
      baseAt,
      quoteAt,
      creditCount: status?.credit_count ?? null,
    };
  return {
    status: "usable",
    reason: null,
    rate: String(rateNumber),
    baseAt,
    quoteAt,
    creditCount: status?.credit_count ?? null,
  };
}

export function fixtureBenchmark(targetAt: string): NormalizedBenchmark {
  return {
    status: "usable",
    reason: null,
    rate: "39.90",
    baseAt: targetAt,
    quoteAt: targetAt,
    creditCount: 0,
  };
}
