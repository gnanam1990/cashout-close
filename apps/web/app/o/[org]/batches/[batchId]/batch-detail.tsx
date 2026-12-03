"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";

type Detail = {
  batch: {
    batch_ref: string;
    status: string;
    revision: number;
    classification: string;
    currency: string;
    program_ref: string;
    current_run_id?: string | null;
  };
  rows: Array<{ payout_id: string; expected_provider_ref: string; approved_local_minor: string }>;
  evidence: Array<{ kind: string; imports: number; rows: number; conflicts: number }>;
  close: { id: string; status: string; json_digest: string } | null;
};
type RunPayload = {
  run: { id: string; status: string; output_digest?: string | null; error_code?: string | null };
  rows: Array<{
    id: string;
    payout_id: string;
    provider_ref: string;
    approved_minor: string;
    settlement_status: string;
    delivery_state: string;
    benchmark_minor: string | null;
    gross_minor: string | null;
    fee_minor: string | null;
    net_minor: string | null;
    residual_minor: string | null;
    approval_gap_minor: string | null;
    reasons: string[];
    explanation: Record<string, unknown>;
  }>;
};

function money(value: string | null, currency: string) {
  if (value === null) return "—";
  return `${(Number(value) / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })} ${currency}`;
}

export function BatchDetail({ org, batchId }: { org: string; batchId: string }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [runData, setRunData] = useState<RunPayload | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const next = await apiFetch<Detail>(`/api/v1/orgs/${org}/batches/${batchId}`);
    setDetail(next);
    if (next.batch.current_run_id) {
      try {
        setRunData(
          await apiFetch<RunPayload>(`/api/v1/orgs/${org}/runs/${next.batch.current_run_id}`),
        );
      } catch {
        /* best effort */
      }
    }
  }
  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [org, batchId]);

  async function upload(kind: "provider" | "receipts", file: File | null) {
    if (!file) return;
    setError(null);
    setMessage(null);
    try {
      const result = await apiFetch<{ revision: number; conflictCount: number }>(
        `/api/v1/orgs/${org}/batches/${batchId}/evidence/${kind}`,
        { method: "POST", body: JSON.stringify(JSON.parse(await file.text())) },
      );
      setMessage(
        `${kind} imported at revision ${result.revision}; conflicts ${result.conflictCount}.`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    }
  }

  async function action(path: string, body: unknown, success: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await apiFetch<{ runId?: string }>(
        `/api/v1/orgs/${org}/batches/${batchId}/${path}`,
        { method: "POST", body: JSON.stringify(body) },
      );
      setMessage(success);
      await load();
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function startRun() {
    if (!detail) return;
    const result = await action(
      "runs",
      { expected_revision: detail.batch.revision },
      "Reconciliation queued. Start the worker if it is not already running.",
    );
    if (result?.runId) {
      for (let i = 0; i < 12; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        try {
          const payload = await apiFetch<RunPayload>(`/api/v1/orgs/${org}/runs/${result.runId}`);
          setRunData(payload);
          if (payload.run.status === "succeeded" || payload.run.status === "failed") break;
        } catch {
          /* poll best effort */
        }
      }
      await load();
    }
  }

  async function rowAction(rowId: string, exceptionAction: "assign" | "accept") {
    setError(null);
    try {
      await apiFetch(`/api/v1/orgs/${org}/rows/${rowId}/exceptions`, {
        method: "POST",
        body: JSON.stringify({
          action: exceptionAction,
          note: exceptionAction === "accept" ? "Reviewed for close" : "Assigned to operations",
        }),
      });
      setMessage(`Exceptions ${exceptionAction === "accept" ? "accepted" : "assigned"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Exception action failed.");
    }
  }

  if (error && !detail)
    return (
      <main className="app-shell narrow-page">
        <p className="form-error">{error}</p>
      </main>
    );
  if (!detail)
    return (
      <main className="app-shell narrow-page">
        <div className="skeleton-line" aria-busy="true" />
      </main>
    );
  const { batch } = detail;
  const canMutate = batch.status === "draft";
  return (
    <main className="app-shell narrow-page">
      <Link href={`/o/${org}/batches`}>← Batches</Link>
      <section className="shell-card">
        <p className="eyebrow">
          {batch.program_ref} · {batch.classification}
        </p>
        <div className="section-heading">
          <h1>{batch.batch_ref}</h1>
          <span className="status-pill">
            {batch.status} · v{batch.revision}
          </span>
        </div>
        <div className="evidence-grid">
          {["approved", "provider", "receipts"].map((kind) => {
            const item = detail.evidence.find((entry) => entry.kind === kind);
            return (
              <div className="metric-card" key={kind}>
                <span>{kind}</span>
                <strong>{item?.rows ?? 0}</strong>
                <small>{item?.conflicts ?? 0} conflicts</small>
              </div>
            );
          })}
        </div>
        {canMutate ? (
          <div className="upload-grid">
            <label className="file-input">
              Provider cash-outs
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => upload("provider", e.target.files?.[0] ?? null)}
              />
            </label>
            <label className="file-input">
              Receipt observations
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => upload("receipts", e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        ) : null}
        <div className="action-row">
          <button
            type="button"
            className="button-link as-button"
            disabled={busy || !canMutate}
            onClick={startRun}
          >
            Run reconciliation
          </button>
          <button
            type="button"
            className="secondary-button"
            disabled={busy || batch.status !== "ready"}
            onClick={() => action("review", {}, "Review requested.")}
          >
            Request review
          </button>
          <button
            type="button"
            className="secondary-button"
            disabled={busy || batch.status !== "review_requested" || !batch.current_run_id}
            onClick={() => action("close", { run_id: batch.current_run_id }, "Batch closed.")}
          >
            Close batch
          </button>
          <button
            type="button"
            className="secondary-button"
            disabled={busy || !batch.status.startsWith("closed")}
            onClick={() => action("corrections", {}, "Correction draft created.")}
          >
            Create correction
          </button>
        </div>
        {detail.close ? (
          <p className="success-text">
            Close export:{" "}
            <a href={`/api/v1/orgs/${org}/closes/${detail.close.id}/export?format=csv`}>
              download redacted CSV
            </a>{" "}
            · digest {detail.close.json_digest.slice(0, 16)}…
          </p>
        ) : null}
        {message ? <p className="success-text">{message}</p> : null}
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      <section className="shell-card">
        <div className="section-heading">
          <h2>Reconciliation</h2>
          {runData ? <span className="status-pill">{runData.run.status}</span> : null}
        </div>
        {runData?.rows.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Payout</th>
                  <th>State</th>
                  <th>Benchmark</th>
                  <th>Net</th>
                  <th>Residual</th>
                  <th>Approval gap</th>
                  <th>Reasons</th>
                  <th>Owner action</th>
                </tr>
              </thead>
              <tbody>
                {runData.rows.map((row) => (
                  <tr key={row.payout_id}>
                    <td>
                      <Link href={`/o/${org}/batches/${batchId}/rows/${row.id}`}>
                        {row.payout_id}
                      </Link>
                      <span className="table-sub">
                        {row.provider_ref} · {row.settlement_status}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`status-pill ${row.delivery_state === "corroborated" ? "good" : "warn"}`}
                      >
                        {row.delivery_state}
                      </span>
                      <span className="table-sub">
                        {String(row.explanation.benchmark_source ?? "")}
                      </span>
                    </td>
                    <td className="numeric">{money(row.benchmark_minor, batch.currency)}</td>
                    <td className="numeric">{money(row.net_minor, batch.currency)}</td>
                    <td className="numeric">{money(row.residual_minor, batch.currency)}</td>
                    <td className="numeric">{money(row.approval_gap_minor, batch.currency)}</td>
                    <td>{row.reasons.length ? row.reasons.join(", ") : "—"}</td>
                    <td>
                      {row.reasons.length ? (
                        <span className="row-actions">
                          <button type="button" onClick={() => rowAction(row.id, "assign")}>
                            Assign
                          </button>
                          <button type="button" onClick={() => rowAction(row.id, "accept")}>
                            Accept
                          </button>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted-text">
            No reconciliation output yet. Import evidence, run the job, then review row-level
            explanations.
          </p>
        )}
      </section>

      <section className="shell-card">
        <h2>Approved rows</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Payout</th>
                <th>Provider ref</th>
                <th>Approved</th>
              </tr>
            </thead>
            <tbody>
              {detail.rows.map((row) => (
                <tr key={row.payout_id}>
                  <td>{row.payout_id}</td>
                  <td>{row.expected_provider_ref}</td>
                  <td className="numeric">{money(row.approved_local_minor, batch.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
