# Isolated update testing: service boundary

Update tests are intended to run in a separate isolated build service. The live application must not execute package code, install package dependencies, apply migrations or start the candidate site in its own process or host environment. A separate directory alone is not a security boundary.

## Current state

The test service verifies the signed update and baseline, assembles the candidate, and sends it to a temporary Render sandbox. It installs locked dependencies, builds the candidate, and starts the production server against fresh temporary database and upload directories. It checks the homepage and admin sign-in over sandbox loopback. The admin polls for a result tied to both artifact hashes. A passing result requires successful startup, both page checks, and confirmed sandbox termination. SQL migration packages and existing site data are outside this check.

## Configuring the handoff

Run `node --experimental-strip-types --experimental-sqlite scripts/update-test-service.mjs` on a separate service host. Locally it listens on loopback. On Render it listens on the assigned port and uses Render-managed HTTPS. Provision the following environment variables on that host:

- `UPDATE_TEST_SERVICE_TOKEN`: a shared secret of at least 32 characters.
- `UPDATE_TEST_SERVICE_DB`: path to a private, persistent SQLite database for job records.
- `UPDATE_TEST_BASELINE_CATALOG_FILE`: the operator-managed release catalog. The test service looks up the exact installed Core version, retrieves that release's ZIP, and checks its signature, version, and SHA-256. An unlisted version cannot be tested.
- For existing single-baseline setups, `UPDATE_TEST_BASELINE_FILE` or `UPDATE_TEST_BASELINE_URL` remains supported as a fallback when no catalog is configured. The service verifies the archive against its signed envelope and pinned hash.
- `UPDATE_TEST_BASELINE_SIGNATURE_FILE`: path to the signed envelope. For the Render service, upload it as the `core.signed.json` secret file.
- `UPDATE_TEST_BASELINE_PUBLIC_KEY` and `UPDATE_TRUSTED_PUBLIC_KEY`: trusted public keys for the baseline and update signatures, respectively.
- `UPDATE_TEST_BASELINE_SHA256`: the expected SHA-256 of the baseline archive.
- `UPDATE_TEST_SERVICE_PORT`: optional loopback listening port.
- `UPDATE_TEST_TLS_CERT_FILE` and `UPDATE_TEST_TLS_KEY_FILE`: optional HTTPS certificate and private key files for direct loopback TLS. Set both together. For a local test certificate, point the preview's `NODE_EXTRA_CA_CERTS` at that certificate before starting Next.js.
- `UPDATE_TEST_RENDER_CLI`: absolute path to an authenticated Render CLI executable on the test service host.
- `UPDATE_TEST_RENDER_GROUP`: Render sandbox group ID. The CLI workspace must be the workspace that owns this group.
- `UPDATE_TEST_RENDER_IMAGE`: immutable ID of an imported Node image with a shell, npm and GNU timeout.
- `UPDATE_TEST_RENDER_NODE_VERSION`: Node version in that image, used for initial compatibility checks. The runner also checks the actual sandbox version before transfer.

Configure the application with `UPDATE_TEST_SERVICE_URL`, the same `UPDATE_TEST_SERVICE_TOKEN`, and the release trust key. The application sends its installed Core version and starts the test as soon as a signed ZIP is staged. Omit the site's `UPDATE_TEST_BASELINE_SHA256` when switching to the catalog so a legacy hash does not pin the site to one baseline. Existing staged ZIPs can still start through **Test update**. A failed handoff leaves the ZIP staged for retry.

The catalog is a JSON file with `format: 1` and a `baselines` object keyed by version (for example `0.1.0`). Each entry contains `url` (the direct HTTPS ZIP address), `sha256` (the lowercase SHA-256 digest), and `signature` (the JSON object produced by the baseline signer). On Render, provide the catalog as a secret file and set `UPDATE_TEST_BASELINE_CATALOG_FILE` to its mounted path. The operator maintains the catalog and the hosted service. The person uploading a ZIP does not supply any of this information.

Run one test service process per database. After a restart, it reports interrupted jobs as failed, and any orphaned Render sandbox expires at its 12-minute runtime limit. The service accepts one active job at a time. User-initiated cancellation remains future work.

Publish one signed archive for each Core version. Keep its version and SHA-256 in the release catalog and preserve the archive in storage. A storage URL can change if the archive bytes stay the same. The service records each verified version and digest in its persistent job database and rejects a different digest for an already pinned version. A correction to release files requires a new version. Keep the database and catalog together when moving the service.

Only sandbox commands receive candidate files. The runner does not pass service credentials or mount site storage into the sandbox. It allows HTTPS egress to the public npm registry and uses `npm ci --ignore-scripts` before running the candidate build in the sandbox. Dependencies requiring lifecycle scripts or a different source may fail this check.

## Required service behaviour

- Accept a job only from an authenticated installation, over a mutually trusted encrypted channel. Limit request size and job duration; never accept a caller-supplied command, local path or arbitrary URL.
- Verify the package against a separately provisioned release public key in the service, including the signed manifest, file hashes and compatibility. Bind every job and report to the complete package SHA-256 and a unique job identifier.
- Run each test in a disposable, unprivileged isolation boundary with no access to the live database, filesystem, runtime environment, credentials, metadata service or container socket. Use restricted network egress and resource limits. Destroy the environment after the job ends or is cancelled.
- Use an explicit, versioned distribution and migration contract before overlaying files or running migrations. Reject unsupported namespaces and versions rather than guessing how package contents map onto an installation.
- Test migrations against a deliberately provided disposable database fixture. Do not copy production data or secrets to the service by default. A representative site snapshot requires a separate design for data minimisation, encryption, transport, access and retention; a clean fixture alone cannot prove an existing installation will upgrade.
- Build the candidate and check public pages, the admin and enabled extensions using only the disposable fixture. Return step outcomes, bounded diagnostics and an explicit list of checks that ran. A failed or unrun required check cannot be reported as a pass.
- The application must persist job state, support cancellation and recover or reconcile interrupted jobs. Prevent concurrent tests and prevent discarding or replacing the staged package while a test is active. Verify the returned job identifier and package hash before presenting results.

## Deployment prerequisites

The repository does not provision the HTTPS service, credentials, release trust keys or production Core distribution. Provision them before enabling the admin workflow in a deployed site. Applying updates and restoring backups remain separate work.

Use `render.update-test.yaml` as the Blueprint path for a separate Render deployment. It starts one web service with a persistent disk for job records and pins the runner CLI download to a verified checksum. Configure a workspace-scoped Render API key with sandbox lifecycle and execution permissions on the test service. Keep the baseline and release signing private keys offline. Only the corresponding public keys belong in the deployed configuration.

For a disposable local check, `node scripts/prepare-update-test-fixture.mjs` creates a signed baseline, signed sample ZIP, public verification keys and a random service token under an ignored `tmp/update-https-*` directory. The signing keys exist only for the duration of the command. Use an isolated preview database and never reuse these credentials for releases. Set `UPDATE_TEST_FIXTURE_PREVIEW=1` to run the preview on a separate port alongside the normal dev server.
## Local install and rollback exercise

Run `node scripts/local-core-install-check.mjs --check-admin` from the repository to exercise the authenticated Extensions endpoints against a disposable Core site. Ports 3410 and 3411 must be free. The script creates its own signing keys in memory and uses a fresh database, test case study, and test setting. It verifies upload, build, install, and baseline registration for the first ZIP. A second ZIP passes its build but deliberately fails during installation after modifying its own copy of the data. The check verifies that the previous release starts again with its content, settings, and baseline intact.

Run with `--interactive` instead to use the actual Extensions page on `http://127.0.0.1:3410/admin/extensions`. Sign in as `local-core` using the disposable password in `fixture-login.txt` under the printed directory. That directory also contains the two signed ZIPs in version order. The local install button appears after a build passes. Stop the exercise with Ctrl+C.

This installation coordinator is a local exercise for its own signed fixtures. It uses the repository's installed dependencies and does not configure hosted deployment or recovery.

### Disposable Render smoke test

Run `node scripts/local-core-install-check.mjs --check-admin --local-hosted-smoke` to rehearse the Render test locally. It uses ports 3420–3422 and stores test site data separately from the candidate builds. The status is available at `http://127.0.0.1:3422/healthz` while the test runs. The command exits with the test result.

The separate `render.core-update-smoke.yaml` Blueprint defines one manually deployed Render service with a persistent disk. The service generates its own test ZIPs and credentials, runs the authenticated Extensions endpoints internally, and exposes the outcome at `/healthz`. It exercises release activation and rollback inside the disposable service. It is not a production installer or a test of Render's deploy and rollback API.
