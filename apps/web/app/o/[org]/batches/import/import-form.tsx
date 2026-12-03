"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

export function ImportBatchForm({ org }: { org: string }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function selectFile(selected: File | null) {
    setFile(selected);
    setError(null);
    setPreview(null);
    if (!selected) return;
    try {
      const parsed = JSON.parse(await selected.text()) as { rows?: unknown[]; batch_ref?: string };
      setPreview(`${parsed.batch_ref ?? "batch"} · ${parsed.rows?.length ?? 0} rows`);
    } catch {
      setError("Choose a valid approved batch JSON file.");
    }
  }

  async function submit() {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const document = JSON.parse(await file.text());
      const result = await apiFetch<{ batchId: string }>(`/api/v1/orgs/${org}/batches`, {
        method: "POST",
        body: JSON.stringify(document),
      });
      router.push(`/o/${org}/batches/${result.batchId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell narrow-page">
      <Link href={`/o/${org}/batches`}>← Batches</Link>
      <section className="shell-card">
        <p className="eyebrow">Approved evidence</p>
        <h1>Import payout batch</h1>
        <p>Use the versioned approved batch JSON contract. Maximum 5 MiB and 5,000 rows.</p>
        <label className="file-input">
          JSON file
          <input
            type="file"
            accept="application/json,.json"
            onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
          />
        </label>
        {preview ? (
          <p className="success-text">Preflight: {preview}</p>
        ) : (
          <p className="muted-text">Missing file. Use the bundled sample for a synthetic demo.</p>
        )}
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button
          className="button-link as-button"
          type="button"
          disabled={!file || loading}
          onClick={submit}
        >
          {loading ? "Importing…" : "Commit import"}
        </button>
      </section>
    </main>
  );
}
