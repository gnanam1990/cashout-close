"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";

type RowPayload = {
  row: {
    payout_id: string;
    provider_ref: string;
    batch_ref: string;
    currency: string;
    classification: string;
    approved_minor: string;
    settlement_status: string;
    delivery_state: string;
    benchmark_minor: string | null;
    approval_to_benchmark_minor: string | null;
    benchmark_to_gross_minor: string | null;
    gross_minor: string | null;
    fee_minor: string | null;
    net_minor: string | null;
    residual_minor: string | null;
    approval_gap_minor: string | null;
    reasons: string[];
    explanation: Record<string, unknown>;
  };
  exceptions: Array<{
    reason_code: string;
    state: string;
    note: string | null;
    acted_at: string | null;
    has_owner: boolean;
  }>;
  chain: {
    network: string;
    verified: boolean;
    failure_reason: string | null;
    amount_atomic: string | null;
    observed_at: string | null;
    operation_type: string | null;
    adapter_mode: string;
    raw_digest: string | null;
  } | null;
  benchmark: {
    asset_id: number;
    currency: string;
    target_at: string;
    base_at: string | null;
    quote_at: string | null;
    rate_text: string | null;
    status: string;
    failure_reason: string | null;
    adapter_mode: string;
    credit_count: number | null;
    signed_offset_seconds: number | null;
    request_digest: string | null;
    response_digest: string | null;
  } | null;
};

function minor(value: string | null, currency: string) {
  return value === null ? "unquantified" : `${value} minor ${currency}`;
}

function digest(value: string | null) {
  return value ? `${value.slice(0, 20)}…` : "—";
}

export function RowDetail({
  org,
  batchId,
  rowId,
}: {
  org: string;
  batchId: string;
  rowId: string;
}) {
  const [payload, setPayload] = useState<RowPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<RowPayload>(`/api/v1/orgs/${org}/rows/${rowId}`)
      .then(setPayload)
      .catch((err) => setError(err instanceof Error ? err.message : "Row failed to load."));
  }, [org, rowId]);

  if (error)
    return (
      <main className="app-shell narrow-page">
        <p className="form-error">{error}</p>
      </main>
    );
  if (!payload)
    return (
      <main className="app-shell narrow-page">
        <div className="skeleton-line" aria-busy="true" />
      </main>
    );
  const { row, chain, benchmark, exceptions } = payload;
  return (
    <main className="app-shell narrow-page">
      <Link href={`/o/${org}/batches/${batchId}`}>← Batch {row.batch_ref}</Link>
      <section className="shell-card">
        <p className="eyebrow">Row drill-down · {row.classification}</p>
        <div className="section-heading">
          <h1>{row.payout_id}</h1>
          <span
            className={`status-pill ${row.delivery_state === "corroborated" ? "good" : "warn"}`}
          >
            {row.delivery_state}
          </span>
        </div>
        <p>
          Exact minor-unit lineage for this payout. Missing evidence is shown as unquantified; no
          inferred value is substituted.
        </p>
        <div className="table-wrap">
          <table>
            <tbody>
              <tr>
                <th>Approved</th>
                <td className="numeric">{minor(row.approved_minor, row.currency)}</td>
              </tr>
              <tr>
                <th>Benchmark market value</th>
                <td className="numeric">{minor(row.benchmark_minor, row.currency)}</td>
              </tr>
              <tr>
                <th>Approval → benchmark</th>
                <td className="numeric">{minor(row.approval_to_benchmark_minor, row.currency)}</td>
              </tr>
              <tr>
                <th>Benchmark → gross</th>
                <td className="numeric">{minor(row.benchmark_to_gross_minor, row.currency)}</td>
              </tr>
              <tr>
                <th>Gross</th>
                <td className="numeric">{minor(row.gross_minor, row.currency)}</td>
              </tr>
              <tr>
                <th>Fee</th>
                <td className="numeric">{minor(row.fee_minor, row.currency)}</td>
              </tr>
              <tr>
                <th>Net observed</th>
                <td className="numeric">{minor(row.net_minor, row.currency)}</td>
              </tr>
              <tr>
                <th>Residual gross − fee − net</th>
                <td className="numeric">{minor(row.residual_minor, row.currency)}</td>
              </tr>
              <tr>
                <th>Approval gap approved − net</th>
                <td className="numeric">{minor(row.approval_gap_minor, row.currency)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="shell-card">
        <h2>Evidence observations</h2>
        <div className="table-wrap">
          <table>
            <tbody>
              <tr>
                <th>Settlement</th>
                <td>
                  {chain
                    ? `${chain.verified ? "verified" : "unverified"} · ${chain.network} · ${chain.adapter_mode}`
                    : "not observed"}
                  <span className="table-sub">
                    amount {chain?.amount_atomic ?? "—"} atomic · digest{" "}
                    {digest(chain?.raw_digest ?? null)}
                  </span>
                </td>
              </tr>
              <tr>
                <th>Benchmark</th>
                <td>
                  {benchmark
                    ? `${benchmark.status} · ${benchmark.adapter_mode} · ${benchmark.rate_text ?? "rate unavailable"} ${benchmark.currency}`
                    : "not observed"}
                  <span className="table-sub">
                    target {benchmark?.target_at ?? "—"} · signed offset{" "}
                    {benchmark?.signed_offset_seconds ?? "—"}s · credits{" "}
                    {benchmark?.credit_count ?? "—"}
                  </span>
                  <span className="table-sub">
                    request {digest(benchmark?.request_digest ?? null)} · response{" "}
                    {digest(benchmark?.response_digest ?? null)}
                  </span>
                </td>
              </tr>
              <tr>
                <th>Explanation</th>
                <td>
                  {String(row.explanation.benchmark_source ?? "unavailable")}
                  <span className="table-sub">
                    settlement source {String(row.explanation.settlement_source ?? "unavailable")}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="shell-card">
        <h2>Exceptions</h2>
        {exceptions.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Reason</th>
                  <th>State</th>
                  <th>Owner</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {exceptions.map((exception) => (
                  <tr key={exception.reason_code}>
                    <td>{exception.reason_code}</td>
                    <td>{exception.state}</td>
                    <td>{exception.has_owner ? "assigned" : "unassigned"}</td>
                    <td>{exception.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted-text">No exception reasons on this row.</p>
        )}
      </section>
    </main>
  );
}
