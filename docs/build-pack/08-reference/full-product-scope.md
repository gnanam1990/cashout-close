# Full product sizing

Estimate for **405–485 substantive development commits**. Each lower or upper figure is a reviewable body-of-work estimate across the specified phases. Commits reflect complete small behaviors, schema changes, migrations, contract integration, incident recovery and regression repairs. Per-module squash merges retain module-level history on main. The estimate applies to development history, not post-squash main count.

| Workstream | Range | Evidence of depth |
|---|---:|---|
| Program and batch intake | 50–60 | Program policy and revision, approved file validation, role-gated import, numeric bounds, atomic 5,000-row batches, incompatible schema and replay handling, second format migration. M01–M02, M08–M09. |
| Settlement adapters | 55–65 | Stellar asset identity/ledger, distinct public and testnet modes, typed pagination/retry, unsupported event reporting, secondary rail finality, partial settlement and mixed batch migrations. M03, M08, M11. |
| Local evidence formats | 55–65 | Provider and receipt schemas, explicit revision provenance, ingest quarantine, authority and evidence independence, scope and classification, split cash-out, refund and reversal. M02, M08, M10. |
| CMC benchmarks | 50–60 | Exact source decimals, key scope, credits, timestamp/precision tolerance, replay-safe cache, historical query fallback, audit provenance, usage monitors, corridor quality and cost reports. M04, M09, M11. |
| Reconcile and investigate | 50–60 | Exact allocation and signed ledger arithmetic, null policy, duplicate and ambiguity handling, live queue consistency, analyst ownership, period variance and corrections. M05, M08–M09. |
| Close and export | 50–60 | Maker/checker rights, revision races, close types, immutable report bytes, correction chain, period closure, scope-safe reviewer export. M06–M07, M09–M10. |
| Data protection and tenancy | 50–60 | Identity and revocation, composite tenant FKs and RLS, bounded raw evidence, encryption, redaction, auditor grants, retention and identity provider controls. M01–M02, M10–M11. |
| Production and pilot operations | 45–55 | Build reproducibility, support/runbooks, visibility, verified backup/restore, rollout, E2E and two-format pilot, measured accuracy and operations. M00, M07, M11–M12. |
| **Total** | **405–485** | The same payout-close product expands in depth, coverage and operational ownership. |

The first product can reach feature completeness with fewer commits. Full estimate assumes a second provider and settlement rail and real pilot feedback. Release scope is judged against test gates and product evidence.
