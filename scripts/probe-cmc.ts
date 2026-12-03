import { redactSensitive } from "./lib/redact";

const required = process.env.ALLOW_LIVE_PROBES === "true";
if (!required) {
  console.log(
    JSON.stringify({
      status: "NOT_RUN",
      reason: "set ALLOW_LIVE_PROBES=true for authorized live probes",
    }),
  );
  process.exit(0);
}
if (!process.env.CMC_API_KEY) {
  console.log(JSON.stringify({ status: "NOT_RUN", reason: "CMC_API_KEY missing" }));
  process.exit(0);
}

const base = process.env.CMC_BASE_URL ?? "https://pro-api.coinmarketcap.com";
if (base !== "https://pro-api.coinmarketcap.com") {
  throw new Error("CMC base URL is not allowlisted");
}
const time = process.env.CMC_PROBE_TIME ?? new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
const url = new URL("/v2/tools/price-conversion", base);
url.searchParams.set("amount", "1");
url.searchParams.set("id", process.env.CMC_ASSET_ID ?? "3408");
url.searchParams.set("convert", process.env.CMC_FIAT ?? "UAH");
url.searchParams.set("time", time);

const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 8000);
try {
  const response = await fetch(url, {
    headers: { "X-CMC_PRO_API_KEY": process.env.CMC_API_KEY, Accept: "application/json" },
    signal: controller.signal,
    redirect: "manual",
  });
  const body = await response.json().catch(() => null);
  console.log(
    JSON.stringify(
      redactSensitive({
        probe: "S01",
        status: response.ok ? "OBSERVED" : "ERROR",
        http_status: response.status,
        endpoint: url.pathname,
        target_time: time,
        error_code: body?.status?.error_code ?? null,
        credit_count: body?.status?.credit_count ?? null,
        response_shape: body ? Object.keys(body) : [],
      }),
    ),
  );
} finally {
  clearTimeout(timeout);
}
