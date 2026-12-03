import Link from "next/link";

export default function Home() {
  return (
    <main className="boot-page">
      <section className="boot-panel">
        <p className="eyebrow">Cashout Close</p>
        <h1>Evidence-based payout reconciliation</h1>
        <p>
          Compare approved payouts with read-only settlement, cash-out, receipt and benchmark
          evidence. Preserve exact minor-unit lineage, assign exceptions for review, and export an
          immutable redacted close.
        </p>
        <p className="home-proof">
          Tenant-isolated review workflow · deterministic reconciliation · SHA-256 export evidence
        </p>
        <Link className="button-link" href="/sign-in">
          Open sign-in
        </Link>
      </section>
    </main>
  );
}
