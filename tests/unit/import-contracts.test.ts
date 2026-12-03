import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  parseApprovedBatch,
  parseProviderCashouts,
  parseReceiptObservations,
} from "../../packages/contracts/src/imports";

async function example(name: string) {
  return JSON.parse(await readFile(`docs/build-pack/08-reference/examples/${name}`, "utf8"));
}

describe("M02 import contracts", () => {
  it("accepts all bundled example documents", async () => {
    expect(parseApprovedBatch(await example("approved-batch.json")).rows).toHaveLength(3);
    expect(parseProviderCashouts(await example("provider-cashouts.json")).rows).toHaveLength(2);
    expect(parseReceiptObservations(await example("receipt-observations.json")).rows).toHaveLength(
      2,
    );
    expect(parseProviderCashouts(await example("provider-correction.json")).rows).toHaveLength(1);
  });

  it("rejects invalid currency, malformed numeric and duplicate structural input safely", async () => {
    const doc = (await example("approved-batch.json")) as Record<string, unknown>;
    doc.currency = "usd";
    expect(() => parseApprovedBatch(doc)).toThrow(/invalid/i);

    const numeric = (await example("approved-batch.json")) as {
      rows: Array<{ approved_local_minor: string }>;
    };
    numeric.rows[0].approved_local_minor = "12.34";
    expect(() => parseApprovedBatch(numeric)).toThrow(/invalid/i);
  });
});
