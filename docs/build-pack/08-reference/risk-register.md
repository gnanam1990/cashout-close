# Risk register

| ID | Risk and detection | Owner and mitigation | Exit evidence |
|---|---|---|---|
| R1 | CMC key entitlement or short historical coverage. Probe S01. | Adapter owner uses timestamp-bound fallback, labels availability and preserves actual receipts. | Authorized current successful dated response or documented degraded behavior. |
| R2 | Partner files cannot join cash-out to payout. S03/S07. | Finance owner requires an approved stable ref and source identifier. No guessing identity from amounts. | Authorized sanitized schema and one matched and one unmatched record. |
| R3 | Provider net conflicts with independent evidence. | Analyst displays both sources and obtains correction, marks exposure unquantified where applicable. | T-028 and unresolved close. |
| R4 | Source records, IDs or trace evidence can identify recipients. | Security owner restricts access, encrypts and deletes by policy, uses demo-only data and allowlisted exports. | T-005, T-037, T-052 and reviewed export. |
| R5 | CMC rate interpreted as the execution rate. | Product labels benchmark with its timestamp and provenance, contract requirements as a separate rule. | UI acceptance and T-022 missing/stale reproduction. |
| R6 | Source rollback/corrections occur after approval. | Finance and storage owners require versions, transactional revision fencing and immutable previous exports. | T-033, T-036, T-048. |
| R7 | Partner, cloud or API subscription terms disallow data use or public payload exposure. | User reviews CMC and pilot terms and permissions. Project stores permitted minimum fields and uses safe exports. | S05, S07 sign-off. |
| R8 | Queue stalls or retry amplifies provider limits. | Ops uses bounded leases, fencing, shared quota and alerts. | T-007, T-008, T-023, T-055–T-056. |
| R9 | Hackathon recording/submission link or external proof missing. | Coordinator schedules S06, uses exact release build and dates; supplies finished approved links. | Verified required artifacts and evidence-backed claims. |
| R10 | Finance team lacks procurement path or pilot baseline. | Product identifies sponsor, operator and cost baseline before proposing price. | Authorized pilot and documented baseline, or explicit NOT_RUN. |
