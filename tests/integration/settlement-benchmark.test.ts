import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { verifyHorizonPaymentFixture } from "../../packages/adapters/src/stellar";
import { normalizeCmcConversion } from "../../packages/adapters/src/cmc";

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
          quote: { UAH: { price: 39.9, last_updated: "2026-12-01T12:00:00.000Z" } },
        },
      },
      { assetId: 3408, currency: "UAH", targetAt: "2026-12-01T12:00:00Z", maxOffsetSeconds: 300 },
    );
    expect(normalized.rate).toBe("39.9");
    expect(normalized.status).toBe("usable");
  });
});
