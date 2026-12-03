import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  fetchHorizonPayment,
  verifyHorizonPaymentFixture,
} from "../../packages/adapters/src/stellar";
import { normalizeCmcConversion, parseCmcConversionText } from "../../packages/adapters/src/cmc";

describe("M03/M04 adapters", () => {
  it("T-016 fixture payment matches exact operation identity", async () => {
    const fixture = JSON.parse(
      await readFile("docs/build-pack/08-reference/examples/horizon-payment.fixture.json", "utf8"),
    );
    const result = verifyHorizonPaymentFixture(
      fixture,
      {
        network: "stellar_testnet",
        transaction_hash: "9d87280aa132762744f571149d6a0053fd158204fa86fbfbd45692d5ae688fec",
        operation_id: "987650002",
        payer: "GBZGEAHI7DAAUPQU2MVZ45WQ5JQQLR3O6BQDJFENGTPRT7KIAAY2AYUY",
        destination: "GCBDGESPREK3ADMPYY3K5LDCJMS4HQB6O373MQNZ3LVOQ5W7VRE3TREV",
        expected_usdc_atomic: "1000000000",
      },
      "GDYCX6ZAOALMMGYO4CFPK3ZFKTGRCA4CO3ILUVJ3VXYXE7P36BA5BNSM",
    );
    expect(result.verified).toBe(true);
    expect(result.amountAtomic).toBe("1000000000");
  });

  it("T-017/T-018 wrong receiver and path payment stay unverified", async () => {
    const fixture = JSON.parse(
      await readFile("docs/build-pack/08-reference/examples/horizon-payment.fixture.json", "utf8"),
    );
    const wrong = verifyHorizonPaymentFixture(
      fixture,
      {
        network: "stellar_testnet",
        transaction_hash: fixture.transaction.hash,
        operation_id: "987650002",
        payer: fixture.operations._embedded.records[0].from,
        destination: fixture.operations._embedded.records[0].from,
        expected_usdc_atomic: "1000000000",
      },
      fixture.operations._embedded.records[0].asset_issuer,
    );
    expect(wrong.verified).toBe(false);
  });

  it("T-021 exact CMC conversion normalizes losslessly", () => {
    const normalized = normalizeCmcConversion(
      {
        status: { error_code: 0, credit_count: 1 },
        data: {
          id: 3408,
          amount: 1,
          last_updated: "2026-12-01T12:00:00.000Z",
          quote: { UAH: { price: "39.9", last_updated: "2026-12-01T12:00:00.000Z" } },
        },
      },
      { assetId: 3408, currency: "UAH", targetAt: "2026-12-01T12:00:00Z", maxOffsetSeconds: 300 },
    );
    expect(normalized.rate).toBe("39.9");
    expect(normalized.status).toBe("usable");
    expect(normalized.offsetSeconds).toBe(0);

    const raw = `{"status":{"error_code":0,"credit_count":1},"data":{"id":3408,"amount":1,"last_updated":"2026-12-01T12:00:00.000Z","quote":{"UAH":{"price":45.149205910322486,"last_updated":"2026-12-01T12:00:00.000Z"}}}}`;
    const lossless = parseCmcConversionText(raw, {
      assetId: 3408,
      currency: "UAH",
      targetAt: "2026-12-01T12:00:00Z",
      maxOffsetSeconds: 300,
    });
    expect(lossless.status).toBe("usable");
    expect(lossless.rate).toBe("45.149205910322486");
    expect(lossless.signedOffsetSeconds).toBe(0);
    expect(lossless.responseDigest).toMatch(/^[0-9a-f]{64}$/);
  });

  it("T-016/T-020 Horizon pagination keeps large operation IDs lossless and bounded", async () => {
    const hash = "a".repeat(64);
    const operationId = "1152921504606846977";
    const issuer = "GDYCX6ZAOALMMGYO4CFPK3ZFKTGRCA4CO3ILUVJ3VXYXE7P36BA5BNSM";
    const firstPage = `{"_links":{"next":{"href":"https://horizon-testnet.stellar.org/transactions/${hash}/operations?cursor=123"}},"_embedded":{"records":[{"id":123,"type":"payment"}]}}`;
    const secondPage = `{"_embedded":{"records":[{"id":${operationId},"type":"payment","transaction_hash":"${hash}","transaction_successful":true,"asset_code":"USDC","asset_issuer":"${issuer}","from":"GBZGEAHI7DAAUPQU2MVZ45WQ5JQQLR3O6BQDJFENGTPRT7KIAAY2AYUY","to":"GCBDGESPREK3ADMPYY3K5LDCJMS4HQB6O373MQNZ3LVOQ5W7VRE3TREV","amount":"100.0000000","created_at":"2026-12-01T10:00:00Z"}]}}`;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url === "https://horizon-testnet.stellar.org")
        return new Response('{"network_passphrase":"Test SDF Network ; September 2015"}');
      if (url.endsWith(`/transactions/${hash}`))
        return new Response(
          `{"hash":"${hash}","successful":true,"created_at":"2026-12-01T10:00:00Z"}`,
        );
      if (url.includes("cursor=123")) return new Response(secondPage);
      if (url.includes(`/transactions/${hash}/operations`)) return new Response(firstPage);
      return new Response("not found", { status: 404 });
    };
    try {
      const result = await fetchHorizonPayment(
        {
          network: "stellar_testnet",
          transaction_hash: hash,
          operation_id: operationId,
          payer: "GBZGEAHI7DAAUPQU2MVZ45WQ5JQQLR3O6BQDJFENGTPRT7KIAAY2AYUY",
          destination: "GCBDGESPREK3ADMPYY3K5LDCJMS4HQB6O373MQNZ3LVOQ5W7VRE3TREV",
          expected_usdc_atomic: "1000000000",
        },
        issuer,
      );
      expect(result.verified).toBe(true);
      expect(result.amountAtomic).toBe("1000000000");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("T-020 Horizon pagination refuses an untrusted next URL", async () => {
    const hash = "b".repeat(64);
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url === "https://horizon-testnet.stellar.org")
        return new Response('{"network_passphrase":"Test SDF Network ; September 2015"}');
      if (url.endsWith(`/transactions/${hash}`))
        return new Response(`{"hash":"${hash}","successful":true}`);
      return new Response(
        `{"_links":{"next":{"href":"https://evil.example/transactions/${hash}/operations?cursor=1"}},"_embedded":{"records":[]}}`,
      );
    };
    try {
      const result = await fetchHorizonPayment(
        {
          network: "stellar_testnet",
          transaction_hash: hash,
          operation_id: "1",
          payer: "payer",
          destination: "destination",
          expected_usdc_atomic: "1",
        },
        "issuer",
      );
      expect(result.verified).toBe(false);
      expect(result.reason).toBe("UNTRUSTED_PAGINATION");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
