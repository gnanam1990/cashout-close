import { redactSensitive } from "./lib/redact";

if (process.env.ALLOW_LIVE_PROBES !== "true") {
  console.log(
    JSON.stringify({
      status: "NOT_RUN",
      reason: "set ALLOW_LIVE_PROBES=true for authorized live probes",
    }),
  );
  process.exit(0);
}

const network = process.env.STELLAR_NETWORK ?? "stellar_testnet";
const base =
  network === "stellar_public"
    ? "https://horizon.stellar.org"
    : "https://horizon-testnet.stellar.org";
if (!["https://horizon.stellar.org", "https://horizon-testnet.stellar.org"].includes(base)) {
  throw new Error("Horizon base URL is not allowlisted");
}
const hash = process.env.STELLAR_PROBE_TX_HASH;
if (!hash) {
  console.log(JSON.stringify({ status: "NOT_RUN", reason: "STELLAR_PROBE_TX_HASH missing" }));
  process.exit(0);
}

const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 8000);
try {
  const response = await fetch(`${base}/transactions/${hash}`, {
    signal: controller.signal,
    redirect: "manual",
  });
  const body = await response.json().catch(() => null);
  console.log(
    JSON.stringify(
      redactSensitive({
        probe: "S02",
        status: response.ok ? "OBSERVED" : "ERROR",
        http_status: response.status,
        network,
        transaction_present: Boolean(body?.hash),
        successful: body?.successful ?? null,
        created_at: body?.created_at ?? null,
      }),
    ),
  );
} finally {
  clearTimeout(timeout);
}
