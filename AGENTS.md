# Capisum payout demo

`index.html` is a standalone HTML and JavaScript demo that calls the staging Customer API. There is no package manager or build step. Keep `config.js` local and ignored. Never embed real credentials in browser code, logs or examples. Verify inline JavaScript offline with `node --check` on each extracted script. Do not submit a payout as a validation step.

## Mandatory shared policy

**Precedence.** Shared security, service boundaries, business rules and contracts take priority over repository instructions. Local rules govern implementation and may strengthen these requirements. Tool preferences come last. If a conflict remains, pause the affected work and request a decision. Historical plans, examples and skill references cannot authorize a product change.

**Working independently.** This guide applies in a standalone clone. Sibling paths identify owners and integration targets. Use local guidance and bundled skills for local work. Read applicable repository rules and named skills first. Work from one repo root at a time. Check `git status -sb` and `git branch --show-current` before editing. Preserve unrelated work. Run each affected repo's verification commands after edits. Keep lint clean, including React hook checks. Derive state or reset it during render instead of synchronously setting state in effects.

### Product and security

- Capisum connects merchants to their own providers. It never holds, receives or settles funds or owns provider KYC. Isolate credentials by merchant and environment. Encrypt provider credentials. Never log secrets, OTPs or tokens.
- Connect-only routing uses the environment's dashboard default per payout currency, virtual account currency or crypto wallet asset. A disconnected default fails with `PROVIDER_NOT_CONNECTED`. Without a default, use the requested `provider` or return `NO_ROUTE_FOUND`. No account default, override toggle, routing rules, backup providers or failover.
- Hosted checkout (Collections) and advanced routing are archived. Preserve the local API and dashboard branches `archive/hosted-checkout` and `archive/advanced-routing`. Never publish them. Do not reactivate or deploy archived capabilities without a separate product decision. Keep legacy data and webhook protections. Never settle historical checkout payments from webhook bodies. Refund endpoints remain unavailable (404 `NOT_FOUND`). Public docs may describe planned capabilities without dates or request examples.

### Contracts and coordinated release

Identify the service, credentials and consumers before changing a contract. Check all affected repositories.

- **Customer API** — `capisum-api /v1/*` uses merchant API keys. Update generators, run `npm run openapi:generate`, `python3 scripts/generate-public-openapi.py` and `npm run postman:sync` from the API. Verify both generated public specs and update customer docs and affected clients.
- **Dashboard** — Only merchant JWT routes on `capisum-api /api/v1/*` belong to `capisum-dashboard`. Update affected callers. Review proxy compatibility and change the allowlist only when required, preserving the `v1/` restriction. Coordinate signed token exchange and matching `AUTH_ASSERTION_*` settings on both sides.
- **Internal operations** — Exclude legacy `capisum-api /api/v1/internal/*` from dashboard access. Keep its internal key isolated pending approved migration. Never expose internal or staff operations through the merchant proxy.
- **Staff** — New staff endpoints belong exclusively to `capisum-admin-api /api/v1/*`. Update the staff spec and `capisum-admin` callers together. Use separate staff JWTs, secrets and sessions. Enforce roles in API and UI and audit every mutation. No merchant JWTs or internal API keys for staff. Keep deployments independent with no runtime HTTP between APIs.
- **Shared database** — Only the staff API migrates `Staff*` tables. The merchant API owns merchant tables. Check the other service's migrations before local `migrate dev` or `db push` on shared Postgres. Confirm the dashboard database before migrating its separate identity schema.
- **Integrations** — Coordinate provider webhook path changes with the website relay and CMS OAuth changes with sveltia-auth. Coordinate egress IP, token and host allowlist changes across wraithpipe, API, dashboard setup and docs.
- **Mandatory synchronization** — In the same task update and compare `capisum-api/src/modules/access/unlocked-accounts.ts` with `capisum-dashboard/lib/access/unlocked-accounts.ts` for identical content. Verify matching filenames and byte-identical `*-setup.json` files in `capisum-dashboard/lib/dashboard/providers/` and `docs/config/`. Keep both generated public OpenAPI copies identical. Check affected pairs before completion. If a required dependency is unavailable, report the exact outstanding edits and checks, mark the task blocked and do not merge or deploy partial work.
- **Review and rollout** — Link related changes, identify affected owners and obtain coordinated review from each affected team before merging. Verify integration across producers and consumers. Document compatibility, deployment order, rollback and post-release checks. Account for automatic deployments on push. Release compatible provider changes before dependent clients, coordinate any required simultaneous cutover and verify all sides before removing compatibility. Block merge and deployment on unresolved drift or failed required checks. Apply the same review to changes to shared guidance and bundled copies.

### Git and migration safeguards

- **Commits and pushes.** Unless the user restricts Git actions, after substantive work, commit and push each affected repo separately without waiting to be asked. Stage only relevant files. Write a concise message explaining why each repo changed. Never skip hooks, force-push `main` or `master`, or commit secrets (including `.env`, `.env.local` and `capisum-api/.infra/*`). Checkout also forbids force-pushing `staging` and committing any `.env*` file. Push to the tracked remote and report hashes and remote status.
- **Branches and releases.** Keep only `staging` and `main` as long-lived branches. Prefer fast-forwards or fully resolved merges. Resolve every conflict without blindly choosing one side. Before merging, require a clean tree. Before merging or deploying, verify shipped files are clean, no schema or SQL files were missed, migrations were reviewed for data loss, no conflicts remain and the build passes.
- **Database changes.** Commit all code, schema, migration and database changes. Every schema change needs a committed Prisma migration. Never leave changes local or apply them ad hoc to a remote database.
  - Use only `prisma migrate deploy` on staging and production. Never run `prisma migrate reset` or `prisma db push --force-reset` there.
  - Never edit or delete an applied migration. Destructive SQL, including truncation and dropping tables or columns, requires explicit user approval.
  - Prefer additive, backward-compatible changes. Complete backfills before tightening constraints.
  - Run migrations before dependent code serves traffic. Verify with `prisma migrate status` after deployment.
