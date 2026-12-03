# Reference implementations

Public README and repository metadata were inspected on 2 December 2026. Use patterns unless dependency and license review explicitly permits code reuse. No source snippets are included.

| Pinned source | Modules | Reuse pattern |
|---|---|---|
| [FlowOps c0431c6](https://github.com/gnanam1990/flowops/tree/c0431c67b62d069ee300773fd2549c64d746667b) | M01, M05, M06, M09, M11 | Canonical settlement evidence, operator and approver boundaries, recoverable reconciliation. Confirm reuse rights before copying. |
| [Stellar SDP 8d834ec](https://github.com/stellar/stellar-disbursement-platform-backend/tree/8d834ec2c61d85934e7bc8c2b07f84ae47cde5e3) | M02, M03, M08, M10 | Disbursement status semantics, org boundaries, external references and bulk import patterns. Apache-2.0. Confirm the actual provider export. |
| [Receipts 029ab22](https://github.com/Sarcastic-Soul/receipts/tree/029ab22cb335770d1fa24a3efe4d76a06f59e15e) | M04, M07, M09 | Exact CMC call provenance and distinct missing-plan states. MIT. Adapt request redaction and treatment of stale observations. |
| [LastMile efea29c](https://github.com/impact-studio-team-1/last-mile/tree/efea29cf2b47552a624e695bea7144dac32652a4) | M02, M05, M06, M08, M10 | Different evidence sources and access boundaries for cash delivery. Confirm reuse rights before copying. |
| [OpenRelief](https://github.com/myounatan/open-relief) | M08, M12 | Humanitarian distribution vocabulary and cross-rail boundaries, examined as product precedent. |
| [Stellar JavaScript SDK](https://github.com/stellar/js-stellar-sdk) | M03, M07 | Public StrKey validation if a dependency is justified. Pin and audit package before adding. Plain Horizon HTTP is sufficient. |

Use standard CI and PostgreSQL job patterns for M00, M01, M11 and M12. Reuse must preserve the local product invariants and provenance. The user's build history favors deterministic policy, durable evidence, explicit approval and independent verification.
