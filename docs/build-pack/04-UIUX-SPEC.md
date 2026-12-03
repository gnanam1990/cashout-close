# Interface specification

## Design reference

Use CMC's finance-dashboard typography and blue accent with Cashout Close's own layout, name and icons. Source HTML and linked stylesheet show Inter and the light theme tokens below. Browser host was unavailable during plan writing, so computed padding, radius, motion and screenshots are unverified. Product-specific spacing and component choices here are proposed. M07 checks contrast and real screenshots at 1440, 768 and 390 px. [Official event](https://coinmarketcap.com/api/resources/api-hackathon-2026-11/)

```css
:root {
  --canvas: #F8FAFD;
  --surface: #FFFFFF;
  --ink: #171924;
  --muted: #58667E;
  --stroke: #CFD6E4;
  --brand: #3861FB;
  --brand-strong: #2A4FD6;
  --good-ink: #17633F;
  --good-bg: #E8F6EE;
  --warn-ink: #78440B;
  --warn-bg: #FFF2D6;
  --bad-ink: #992739;
  --bad-bg: #FCECEF;
  --focus: #2A4FD6;
  --font-ui: Inter, system-ui, sans-serif;
  --radius-card: 12px;
  --radius-control: 8px;
}
@theme inline {
  --color-canvas: var(--canvas);
  --color-surface: var(--surface);
  --color-ink: var(--ink);
  --color-muted: var(--muted);
  --color-stroke: var(--stroke);
  --color-brand: var(--brand);
  --font-sans: var(--font-ui);
}
```

Use strong brand blue for filled buttons with white text and verify WCAG contrast. Ink 28/34 semibold page title, 20/28 section title, 14/20 body and dense table, 12/18 support labels. Numerical text uses tabular numerals and suffix currency. Use 4/8/12/16/24/32 spacing. Keep touch targets at least 44 px. Under reduced motion remove transforms and animated count-up. Keep skeleton empty states differentiated from a legitimate zero. Use short color transitions only and always include text with icons or color. Never put sensitive values in page titles, browser URLs, client telemetry or visible breadcrumbs.

## Shell and routes

| Screen | Layout and actions | Empty, loading, error and success states |
|---|---|---|
| /sign-in | Centered narrow panel with Cashout Close, email, password and Sign in. Return to prior route only after same-origin path validation. | Loading disables duplicate submits and says “Signing in”. Error says “Check your sign-in details.” Success routes to permitted org. |
| /o/{org}/batches | Top org switcher and nav Batches, Exceptions, Exports. Header “Payout batches” / Import batch. Table Batch, Program, Approved, Verified, Open cases, Last run, Close. | Empty “Import an approved payout batch to begin.” Loading skeleton and aria-busy. Error offers retry. Success shows counts and versions, with filter by period and state. |
| /o/{org}/batches/import | Select program, upload approved file, preflight preview, then commit. Render a small validation summary and errors by safe line index. | Missing file hint and sample link. Validating file shows progress. Invalid issues retain form, avoid sensitive echo, and focus summary. Success opens imported revision. |
| /o/{org}/batches/{id} | Header with close status and revision. Summary chips Approved, Reported delivered, Independently corroborated, Unresolved. Evidence area with record counts and provider/receipt import, queue work and Review. Table by payment status with local amounts and links. | Missing partner data callout and instruction. Pending run persistent across reload, poll authorized job id. Old results show superseded notice. Errors distinguish failed/unsupported/retryable/quote unavailable. |
| /o/{org}/batches/{id}/rows/{row} | Internal page or desktop drawer plus URL. At top outcome, local amounts and owner. Ledger presents A, B, G, F, N, then signed components. Evidence tabs Approved, Stellar, Partner, Receipt, Benchmark. Actions assign, propose review, attach next revision via imports. | Missing values show “Unknown” plus reason. Stale quote shows time difference and “Benchmark unavailable for this time.” Conflict shows both observations internally and never selects a verified total. |
| /o/{org}/exceptions | Filterable persistent list by owner, age, amount band and exception type. Include no assistant chat. | Empty clear vs no filter matches. Unknown amount has no implied zero or risk color. Error preserves filters. Success offers scoped link to the record. |
| /o/{org}/batches/{id}/review | Compare frozen result revision, evidence levels, variances and open exceptions. Reviewer sees complete/with exceptions choice and confirmation reason. | Unauthorized approver sees safe read-only view or 403 as appropriate. Stale submit shows “Evidence changed. Review the latest run.” Success navigates to sealed version. |
| /o/{org}/batches/{id}/closes/{close} | Immutable close summary, chronological versions, Export CSV/JSON, start correction for operators only. Donor-facing export has aggregate rows and pseudonymous presentation IDs minted per close. | Incomplete marked “Closed with open exceptions.” Missing prior due to policy clearly labeled. Downloads use audited event. |
| /o/{org}/settings | Admin-only program policies and access summary. Event release provisions policies and users by controlled CLI, shows current immutable version. M10–M11 add managed roles, retention and auditor scope. | Unsupported settings omitted in MVP. Role and policy changes are confirmed and audit-listed. |

UI data derives exclusively from API results. Summary cards define denominators in tooltips linked to accessible label text. State combinations distinguish synthetic demo evidence, publicly observed chain, provider-reported cash-out, independent receipt and market benchmark. If a live rate changes between recordings the chart and script must reflect the real displayed result. Show timestamps in UTC by default. Optional local display must include zone and exact time when needed. Use logical tab order, focus trap and restoration for dialogs, human-readable toast paired with inline status, accessible data-table headers and text replacements for visual charts. At 390 px render essential fields as a stacked row card or allow localized table scrolling with row identifier visible. Do not rely on drag-only actions or hover.
