# Cashout Close coding-agent rules

## Scope

Read docs/build-pack/README.md and the normative PRD, technical design and test plan. Work from the Cashout Close repo root. Use Node 22, pnpm, strict TypeScript, Next.js App Router, PostgreSQL 16 and a separate Node worker. Pin dependencies, package manager and runtime versions in M00. PostgreSQL and the worker are authoritative for jobs and business state. Use JSON Schema as the external contract and keep runtime validators aligned. Use bigint or bounded fixed-point arithmetic.

Start with the assigned module tests red. Record commands, exit status, environment and evidence in PROVEN.md and architectural deviations in DECISIONS.md. Keep fixture, public, keyless, authenticated and production evidence labeled. Validate database constraints against a throwaway database. Require a clean-checkout acceptance run before each release. Follow the cut list when capacity is tight.

## GitHub delivery

M00 prepares CI for PRs and main, a PR template and branch protection with required verify checks. Repository creation, first default-branch bootstrap, branch settings, pushing or merging take place when the build coordinator has authorized the named remote and exact scope. Use an existing authorized repository when provided. For a new authorized public repo, the coordinator provisions the initial default branch before protection, then M00 goes through a PR. Module workers hand off their local branch and evidence if remote steps belong to the coordinator.

Each module uses its own feat branch from current main and its own PR. Run local lint, format check, typecheck and tests. Create the PR with exact evidence, wait for required checks to pass using the host's supported check monitor, review the PR diff against the module DoD, squash merge and delete the remote feature branch. Begin the next module after the prior merge. Keep coherent reviewable branch commits and meaningful history. Use the configured tool for GitHub operations. Tag the event release in M07 and the full release in M12 after authorized acceptance.

## Trust rules

- Human-operated steps cover new accounts, accepted terms, CMC key provisioning, permission changes, publication, judging submission and use of live customer records. At each required step surface the action and scope to the owner. Continue independent local work while waiting.
- Never commit secrets, recipient identities, provider private files, full wallet-to-recipient mappings, or an unredacted provider response.
- Quote evidence can explain market variation. Local cash delivery needs the corresponding settlement or receipt evidence. Preserve evidence level even when finance accepts an exception.
- All external requests are read-only, server-side and bounded. No asset custody, transfer signing, beneficiary scoring, autonomous payment action or model decision.
- Closed versions are immutable. A correction appends evidence and a new review and close. The first close remains retrievable within permission and retention rules.
