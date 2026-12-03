/* eslint-disable @typescript-eslint/no-explicit-any */
export interface ExpectedChainInput {
  network: string;
  transaction_hash: string;
  operation_id: string;
  payer: string;
  destination: string;
  expected_usdc_atomic: string;
}

export interface ChainVerification {
  verified: boolean;
  reason: string | null;
  amountAtomic: string | null;
  observedAt: string | null;
  operationType: string | null;
  digestInput: unknown;
}

function atomicUnits(amount: string) {
  const [whole = "0", fraction = ""] = amount.split(".");
  return `${BigInt(whole) * 10_000_000n + BigInt((fraction + "0000000").slice(0, 7))}`;
}

export function verifyHorizonPaymentFixture(
  fixture: any,
  expected: ExpectedChainInput,
  issuer: string,
): ChainVerification {
  const tx = fixture?.transaction;
  const records = fixture?.operations?._embedded?.records ?? [];
  const op = records.find((row: any) => String(row.id) === expected.operation_id);
  const fail = (reason: string): ChainVerification => ({
    verified: false,
    reason,
    amountAtomic: null,
    observedAt: null,
    operationType: op?.type ?? null,
    digestInput: { tx: tx?.hash, op: op?.id },
  });
  if (!tx?.hash || tx.hash !== expected.transaction_hash) return fail("TRANSACTION_NOT_FOUND");
  if (tx.successful !== true) return fail("TRANSACTION_FAILED");
  if (!op) return fail("OPERATION_NOT_FOUND");
  if (op.transaction_successful !== true) return fail("OPERATION_FAILED");
  if (op.type !== "payment") return fail("UNSUPPORTED_OPERATION");
  if (op.asset_code !== "USDC" || op.asset_issuer !== issuer) return fail("ASSET_MISMATCH");
  if (op.from !== expected.payer) return fail("PAYER_MISMATCH");
  if (op.to !== expected.destination) return fail("DESTINATION_MISMATCH");
  const amount = atomicUnits(String(op.amount)).toString();
  if (amount !== expected.expected_usdc_atomic) return fail("AMOUNT_MISMATCH");
  return {
    verified: true,
    reason: null,
    amountAtomic: amount,
    observedAt: op.created_at ?? tx.created_at ?? null,
    operationType: op.type,
    digestInput: { tx: tx.hash, op: op.id },
  };
}

export async function fetchHorizonPayment(
  expected: ExpectedChainInput,
  issuer: string,
): Promise<ChainVerification> {
  const base =
    expected.network === "stellar_public"
      ? "https://horizon.stellar.org"
      : "https://horizon-testnet.stellar.org";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const [transactionResponse, operationsResponse] = await Promise.all([
      fetch(`${base}/transactions/${expected.transaction_hash}`, {
        signal: controller.signal,
        redirect: "error",
        headers: { accept: "application/json" },
      }),
      fetch(`${base}/transactions/${expected.transaction_hash}/operations`, {
        signal: controller.signal,
        redirect: "error",
        headers: { accept: "application/json" },
      }),
    ]);
    if (!transactionResponse.ok || !operationsResponse.ok) {
      return {
        verified: false,
        reason: "TRANSACTION_NOT_FOUND",
        amountAtomic: null,
        observedAt: null,
        operationType: null,
        digestInput: { transaction_hash: expected.transaction_hash },
      };
    }
    const transaction = await transactionResponse.json();
    const operations = await operationsResponse.json();
    return verifyHorizonPaymentFixture({ transaction, operations }, expected, issuer);
  } catch {
    return {
      verified: false,
      reason: "HORIZON_UNAVAILABLE",
      amountAtomic: null,
      observedAt: null,
      operationType: null,
      digestInput: { transaction_hash: expected.transaction_hash },
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function verifySyntheticChain(expected: ExpectedChainInput): ChainVerification {
  return {
    verified: true,
    reason: null,
    amountAtomic: expected.expected_usdc_atomic,
    observedAt: "2026-12-01T10:00:00Z",
    operationType: "payment",
    digestInput: {
      synthetic_fixture: true,
      transaction_hash: expected.transaction_hash,
      operation_id: expected.operation_id,
    },
  };
}
