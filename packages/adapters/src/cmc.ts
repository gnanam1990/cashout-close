/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";

export interface NormalizedBenchmark {
  status: "usable" | "unusable";
  reason: string | null;
  rate: string | null;
  baseAt: string | null;
  quoteAt: string | null;
  creditCount: number | null;
  offsetSeconds?: number | null;
  signedOffsetSeconds?: number | null;
  responseDigest?: string | null;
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
  const rateText = typeof quote.price === "string" ? quote.price : null;
  const boundedDecimal =
    rateText !== null &&
    /^\d+(?:\.\d{1,18})?$/.test(rateText) &&
    /[1-9]/.test(rateText.replace(".", "")) &&
    rateText.replace(".", "").replace(/^0+(?=\d)/, "").length <= 38;
  if (!boundedDecimal)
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
      rate: rateText,
      baseAt,
      quoteAt,
      creditCount: status?.credit_count ?? null,
      offsetSeconds: offset,
      signedOffsetSeconds: quoteAtSeconds - target,
    };
  return {
    status: "usable",
    reason: null,
    rate: rateText,
    baseAt,
    quoteAt,
    creditCount: status?.credit_count ?? null,
    offsetSeconds: offset,
    signedOffsetSeconds: quoteAtSeconds - target,
  };
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractPriceText(text: string, currency: string) {
  const quotePattern = new RegExp(
    `"quote"\\s*:\\s*\\{[\\s\\S]*?"${escapeRegex(currency)}"\\s*:\\s*\\{([\\s\\S]*?)\\}`,
  );
  const quoteObject = quotePattern.exec(text)?.[1];
  if (!quoteObject) return null;
  return /"price"\s*:\s*(-?\d+(?:\.\d+)?)/.exec(quoteObject)?.[1] ?? null;
}

export function parseCmcConversionText(
  text: string,
  input: { assetId: number; currency: string; targetAt: string; maxOffsetSeconds: number },
): NormalizedBenchmark {
  const body = JSON.parse(text);
  const priceText = extractPriceText(text, input.currency);
  if (priceText && body?.data?.quote?.[input.currency]) {
    body.data.quote[input.currency].price = priceText;
  }
  const normalized = normalizeCmcConversion(body, input);
  normalized.responseDigest = createHash("sha256").update(text).digest("hex");
  return normalized;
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

export async function fetchCmcConversion(input: {
  apiKey: string;
  assetId: number;
  currency: string;
  targetAt: string;
  maxOffsetSeconds: number;
}): Promise<NormalizedBenchmark> {
  const url = new URL("https://pro-api.coinmarketcap.com/v2/tools/price-conversion");
  url.searchParams.set("id", String(input.assetId));
  url.searchParams.set("amount", "1");
  url.searchParams.set("convert", input.currency);
  url.searchParams.set("time", input.targetAt);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: "error",
      headers: { accept: "application/json", "X-CMC_PRO_API_KEY": input.apiKey },
    });
    if (!response.ok)
      return {
        status: "unusable",
        reason: `HTTP_${response.status}`,
        rate: null,
        baseAt: null,
        quoteAt: null,
        creditCount: null,
      };
    return parseCmcConversionText(await response.text(), input);
  } catch {
    return {
      status: "unusable",
      reason: "CMC_UNAVAILABLE",
      rate: null,
      baseAt: null,
      quoteAt: null,
      creditCount: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}
