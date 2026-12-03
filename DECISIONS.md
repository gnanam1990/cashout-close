# Decisions

| Date       | Decision                                                                                                                       | Reason                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-03 | Use the build-pack TypeScript stack: Node 22, Next.js App Router, strict TypeScript, PostgreSQL 16 and a separate Node worker. | Owner selected the default TypeScript stack after considering Go/Rust.                                                            |
| 2026-12-03 | Use direct-to-main commits rather than the pack's default PR-per-module workflow.                                              | Owner explicitly requested every commit to land on main. CI still runs on main and pull requests.                                 |
| 2026-12-03 | Local Docker PostgreSQL uses disposable dev-only credentials on port 55432.                                                    | Avoids conflicting with the host PostgreSQL on 5432; credentials are not production secrets and are never used for live evidence. |
