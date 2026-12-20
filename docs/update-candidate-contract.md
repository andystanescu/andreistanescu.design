# Candidate installation contract, draft version 1

This contract defines a **test candidate**, not a production installer or an existing Core distribution. `planCandidateUpdate` produces a logical plan only: it does not verify an artifact's bytes, extract files, apply migrations, execute code or build a site. Only pass it a manifest returned by `validateUpdatePackage` after signature and file verification. The separate service must independently verify both the signed update and the baseline before using a plan.

## Baseline

The service starts from an immutable, independently obtained complete Core baseline, identified by a lowercase SHA-256 digest, numeric Core version and list of installed extension IDs. Its build input must include the application source, dependency lockfile and build configuration. Dependencies must come from a separately controlled, pinned source; customer data, credentials, `.env` files, uploads and `node_modules` are not part of the baseline. The service must verify the actual baseline bytes against the supplied digest and obtain it from a trusted release source. A digest in a job request alone does not establish trust. The repository can generate a provisional [Core test baseline](core-test-baseline.md); the complete commercial baseline artifact and its trusted distribution mechanism do not exist yet.

The baseline descriptor used by the planner is `{ format: 1, coreVersion, artifactSha256, extensions: ["insights"] }`. A Core-only baseline can be authenticated with `verifySignedBaseline` and an independently provisioned trusted key; the tool produces the planner's descriptor only after verifying the signature, size and archive hash. The current signer produces Core-only descriptors. Extension IDs are lowercase kebab-case, unique, and `core` is reserved. The signed update must not be older than the baseline and the baseline must meet the update's `minimumCore`. Node compatibility must be checked by the package validator against the test runtime. Only extensions already declared in the baseline may be updated; installing, removing, enabling or disabling extensions is outside this contract. Extension versions and compatibility rules still need a separate signed registry before independently versioned extensions can be supported.

## Layout and mappings

The runner constructs a fresh candidate workspace with sibling `site/` and `migrations/` directories. Paths in this document are relative to that workspace. The following mappings are exact and case-sensitive:

| Signed package entry | Candidate destination |
| --- | --- |
| `payload/app/src/...`, `public/...`, `scripts/...`, `packages/...` | `site/src/...`, `site/public/...`, `site/scripts/...`, `site/packages/...` |
| `payload/app/package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json` | Same filename under `site/` |
| `payload/extensions/<id>/...` | `site/src/modules/<id>/...`, only for an extension in the baseline |
| `payload/migrations/core/NNNN-name.sql` | `migrations/core/NNNN-name.sql` |
| `payload/migrations/extensions/<id>/NNNN-name.sql` | `migrations/extensions/<id>/NNNN-name.sql`, only for an extension in the baseline |

Core update paths cannot write to `site/src/modules/`; extensions own that namespace. Files replace or add files in the disposable candidate only; this contract has no delete or rename operation. Unknown namespaces, unsafe paths, duplicate or case-insensitively colliding destinations, file/directory conflicts and missing extensions are rejected. The future runner must extract from the verified byte snapshot, protect against symlink and path races, and verify the destination and digest for each file. It must never overlay the live installation.

## Migrations

Migration names use a four-digit nonzero number and lowercase kebab-case name, such as `0001-add-index.sql`. Numbers are unique within their owner. The plan orders Core migrations by number, followed by extension owners in lexical order and then their migrations by number. File hashes come from the signed manifest. A future migration executor must have a durable ledger keyed by owner and number, reject a changed hash for an already applied migration, run unapplied migrations transactionally on a disposable SQLite fixture, and stop and report failure on any error. It must not silently skip errors or claim success for an unrun migration.

The current application uses TypeScript-based initialization and extension hooks, not this SQL migration format. No executor or integration with those existing migrations is implemented. SQL statements can themselves contain unsafe operations; a signed file and a transaction are not a sandbox. Execution requires the isolated service and an explicit SQLite permissions and transaction policy. Production data must not be sent to the test service by default.

## Verification limits

`assembleCandidate` independently verifies the signed baseline, its configured hash and the signed update before constructing an in-memory file map using the plan. It validates the restricted archive structure and rejects path conflicts. The test service passes this verified file map to the Render runner. The fixture tests cover the provisional baseline, a signed update, a wrong baseline hash and tampered update bytes.

The runner builds against a clean database in a temporary environment. SQL migration execution and runtime page checks are outside the current build test. See the [test service setup](update-test-isolation.md).
