import { describe, expect, it } from "vitest";
import {
  marketValueMinor,
  reconcileRow,
  type ReconcileInput,
} from "../../packages/domain/src/reconcile";

function base(overrides: Partial<ReconcileInput> = {}): ReconcileInput {
  return {
    approvedMinor: 400000n,
    convertedUsdcAtomic: 1000000000n,
    benchmarkRate: "39.90",
    grossMinor: 400000n,
    feeMinor: 0n,
    netMinor: 400000n,
    settlementVerified: true,
    deliveryState: "corroborated",
    evidenceConflict: false,
    residualToleranceMinor: 100n,
    maxApprovalGapMinor: 30000n,
    ...overrides,
  };
}

describe("M05 reconciliation vectors", () => {
  it("market value rounds once at minor-unit boundary", () => {
    expect(marketValueMinor(1000000000n, "39.90")).toBe(399000n);
    expect(marketValueMinor(10000000n, "1.005")).toBe(101n);
    expect(marketValueMinor(10000000n, "1.0049")).toBe(100n);
  });

  it("T-026 exact variance telescopes", () => {
    const result = reconcileRow(base({ grossMinor: 390000n, feeMinor: 5000n, netMinor: 375000n }));
    expect(result.benchmarkMinor).toBe(399000n);
    expect(result.approvalToBenchmarkMinor).toBe(1000n);
    expect(result.benchmarkToGrossMinor).toBe(9000n);
    expect(result.residualMinor).toBe(10000n);
    expect(result.approvalGapMinor).toBe(25000n);
    expect(result.reasons).toContain("RESIDUAL_OVER_TOLERANCE");
  });

  it("T-027 stale quote only nulls derived benchmark branches", () => {
    const result = reconcileRow(
      base({ benchmarkRate: null, grossMinor: 390000n, feeMinor: 5000n, netMinor: 375000n }),
    );
    expect(result.benchmarkMinor).toBeNull();
    expect(result.approvalToBenchmarkMinor).toBeNull();
    expect(result.benchmarkToGrossMinor).toBeNull();
    expect(result.residualMinor).toBe(10000n);
    expect(result.approvalGapMinor).toBe(25000n);
  });

  it("T-028 unobserved and conflicting states stay distinct", () => {
    const missing = reconcileRow(
      base({
        convertedUsdcAtomic: null,
        benchmarkRate: null,
        grossMinor: null,
        feeMinor: null,
        netMinor: null,
        settlementVerified: false,
        deliveryState: "unobserved",
      }),
    );
    expect(missing.approvalGapMinor).toBeNull();
    expect(missing.reasons).toContain("CASHOUT_UNOBSERVED");
    const conflict = reconcileRow(
      base({ netMinor: null, evidenceConflict: true, deliveryState: "conflicting" }),
    );
    expect(conflict.residualMinor).toBeNull();
    expect(conflict.reasons).toContain("CONFLICTING_EVIDENCE");
  });
});
