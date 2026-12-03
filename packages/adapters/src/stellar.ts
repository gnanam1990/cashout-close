/* eslint-disable @typescript-eslint/no-explicit-any */

const SYNTHETIC_USDC_ISSUER = "GDYCX6ZAOALMMGYO4CFPK3ZFKTGRCA4CO3ILUVJ3VXYXE7P36BA5BNSM";

const SYNTHETIC_PAYMENTS = [
  {
    hash: "6c44b43c8bf453342a931c03e3486e1e6b227823aa7690d7df37d23d9242b08d",
    operationId: "987650001",
    payer: "GBZGEAHI7DAAUPQU2MVZ45WQ5JQQLR3O6BQDJFENGTPRT7KIAAY2AYUY",
    destination: "GCPLMTQECSXUZRLPH6L6ZTG4LH7AFLJJL37KHAYF5PIH5YTQ325XIF6A",
    amount: "100.0000000",
  },
  {
    hash: "9d87280aa132762744f571149d6a0053fd158204fa86fbfbd45692d5ae688fec",
    operationId: "987650002",
    payer: "GBZGEAHI7DAAUPQU2MVZ45WQ5JQQLR3O6BQDJFENGTPRT7KIAAY2AYUY",
    destination: "GCBDGESPREK3ADMPYY3K5LDCJMS4HQB6O373MQNZ3LVOQ5W7VRE3TREV",
    amount: "100.0000000",
  },
  {
    hash: "4e5a871c9bf5d6c4bc9e3ec9fe311d57f2db53789cdee1223d8bc09f2dcb23f1",
    operationId: "987650003",
    payer: "GBZGEAHI7DAAUPQU2MVZ45WQ5JQQLR3O6BQDJFENGTPRT7KIAAY2AYUY",
    destination: "GAUISVJJHADJLNFC5JJGS4GYXFB2SCAYU2Q5KJZDGV7QG4VOPGAJ646J",
    amount: "100.0000000",
  },
];

function syntheticFixtureFor(transactionHash: string) {
  const payment = SYNTHETIC_PAYMENTS.find((row) => row.hash === transactionHash);
  if (!payment) return null;
  return {
    transaction: {
      hash: payment.hash,
      successful: true,
      created_at: "2026-12-01T10:00:00Z",
      ledger: 123456,
    },
    operations: {
      _embedded: {
        records: [
          {
            id: payment.operationId,
            paging_token: payment.operationId,
            type: "payment",
            transaction_hash: payment.hash,
            transaction_successful: true,
            asset_type: "credit_alphanum4",
            asset_code: "USDC",
            asset_issuer: SYNTHETIC_USDC_ISSUER,
            from: payment.payer,
            to: payment.destination,
            amount: payment.amount,
            created_at: "2026-12-01T10:00:00Z",
          },
        ],
      },
    },
  };
}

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
  if (!/^\d+(?:\.\d{1,7})?$/.test(amount)) throw new Error("Invalid Stellar amount");
  const [whole = "0", fraction = ""] = amount.split(".");
  return `${BigInt(whole) * 10_000_000n + BigInt((fraction + "0000000").slice(0, 7))}`;
}

function parseHorizonJsonText(text: string) {
  return JSON.parse(text.replace(/("id"\s*:\s*)(\d+)/g, '$1"$2"'));
}

function chainFailure(reason: string, digestInput: unknown): ChainVerification {
  return {
    verified: false,
    reason,
    amountAtomic: null,
    observedAt: null,
    operationType: null,
    digestInput,
  };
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
  if (op.transaction_hash && op.transaction_hash !== expected.transaction_hash)
    return fail("OPERATION_TRANSACTION_MISMATCH");
  if (op.transaction_successful !== true) return fail("OPERATION_FAILED");
  if (op.type !== "payment") return fail("UNSUPPORTED_OPERATION");
  if (op.asset_code !== "USDC" || op.asset_issuer !== issuer) return fail("ASSET_MISMATCH");
  if (op.from !== expected.payer) return fail("PAYER_MISMATCH");
  if (op.to !== expected.destination) return fail("DESTINATION_MISMATCH");
  let amount: string;
  try {
    amount = atomicUnits(String(op.amount)).toString();
  } catch {
    return fail("AMOUNT_MISMATCH");
  }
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
      : expected.network === "stellar_testnet"
        ? "https://horizon-testnet.stellar.org"
        : null;
  if (!base) return chainFailure("NETWORK_MISMATCH", { network: expected.network });
  const expectedPassphrase =
    expected.network === "stellar_public"
      ? "Public Global Stellar Network ; September 2015"
      : "Test SDF Network ; September 2015";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const digestInput = {
    transaction_hash: expected.transaction_hash,
    operation_id: expected.operation_id,
  };
  try {
    const headers = { accept: "application/json" };
    const encodedHash = encodeURIComponent(expected.transaction_hash);
    const [rootResponse, transactionResponse, firstOperationsResponse] = await Promise.all([
      fetch(base, { signal: controller.signal, redirect: "error", headers }),
      fetch(`${base}/transactions/${encodedHash}`, {
        signal: controller.signal,
        redirect: "error",
        headers,
      }),
      fetch(`${base}/transactions/${encodedHash}/operations?limit=200`, {
        signal: controller.signal,
        redirect: "error",
        headers,
      }),
    ]);
    if (!rootResponse.ok) return chainFailure("HORIZON_UNAVAILABLE", digestInput);
    const root = parseHorizonJsonText(await rootResponse.text());
    if (root?.network_passphrase !== expectedPassphrase)
      return chainFailure("NETWORK_MISMATCH", {
        ...digestInput,
        network: expected.network,
      });
    if (!transactionResponse.ok || !firstOperationsResponse.ok)
      return chainFailure("TRANSACTION_NOT_FOUND", digestInput);
    const transaction = parseHorizonJsonText(await transactionResponse.text());
    const records: any[] = [];
    let operationsResponse = firstOperationsResponse;
    let pages = 0;
    for (;;) {
      const operations = parseHorizonJsonText(await operationsResponse.text());
      records.push(...(operations?._embedded?.records ?? []));
      if (
        records.some((row) => String(row.id) === expected.operation_id) ||
        pages >= 4 ||
        !operations?._links?.next?.href
      )
        break;
      const baseUrl = new URL(base);
      const nextUrl = new URL(operations._links.next.href, base);
      if (
        nextUrl.origin !== baseUrl.origin ||
        nextUrl.pathname !== `/transactions/${expected.transaction_hash}/operations`
      )
        return chainFailure("UNTRUSTED_PAGINATION", digestInput);
      operationsResponse = await fetch(nextUrl, {
        signal: controller.signal,
        redirect: "error",
        headers,
      });
      if (!operationsResponse.ok) return chainFailure("HORIZON_UNAVAILABLE", digestInput);
      pages += 1;
    }
    return verifyHorizonPaymentFixture(
      { transaction, operations: { _embedded: { records } } },
      expected,
      issuer,
    );
  } catch {
    return chainFailure("HORIZON_UNAVAILABLE", digestInput);
  } finally {
    clearTimeout(timeout);
  }
}

export function verifySyntheticChain(
  expected: ExpectedChainInput,
  issuer = SYNTHETIC_USDC_ISSUER,
): ChainVerification {
  const fixture = syntheticFixtureFor(expected.transaction_hash);
  const verified = fixture
    ? verifyHorizonPaymentFixture(fixture, expected, issuer)
    : {
        verified: false,
        reason: "TRANSACTION_NOT_FOUND",
        amountAtomic: null,
        observedAt: null,
        operationType: null,
        digestInput: { transaction_hash: expected.transaction_hash },
      };
  return {
    ...verified,
    digestInput: {
      synthetic_fixture: true,
      transaction_hash: expected.transaction_hash,
      operation_id: expected.operation_id,
      result: verified.digestInput,
    },
  };
}
