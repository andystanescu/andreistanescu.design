# Isolated update testing: service boundary

Update tests are intended to run in a separate isolated build service. The live application must not execute package code, install package dependencies, apply migrations or start the candidate site in its own process or host environment. A separate directory alone is not a security boundary.

## Current state

The test service verifies the signed update and baseline, assembles the candidate, and sends it to a temporary Render sandbox. It installs locked dependencies and runs the production build with fresh temporary database and upload directories. The admin polls for a result tied to both artifact hashes. A successful build is reported only after Render confirms termination. SQL migration packages are explicitly unsupported for this check. The build does not cover runtime pages or existing site data.

## Configuring the handoff

Run `node --experimental-strip-types --experimental-sqlite scripts/update-test-service.mjs` on a separate service host. Locally it listens on loopback. On Render it listens on the assigned port and uses Render-managed HTTPS. Provision the following environment variables on that host:

- `UPDATE_TEST_SERVICE_TOKEN`: a shared secret of at least 32 characters.
- `UPDATE_TEST_SERVICE_DB`: path to a private, persistent SQLite database for job records.
- `UPDATE_TEST_BASELINE_FILE` or `UPDATE_TEST_BASELINE_URL`: the separately provisioned archive, either on disk or at a fixed HTTPS artifact URL. The service verifies the downloaded bytes against the signed envelope and pinned hash.
- `UPDATE_TEST_BASELINE_SIGNATURE_FILE`: path to the signed envelope. For the Render service, upload it as the `core.signed.json` secret file.
- `UPDATE_TEST_BASELINE_PUBLIC_KEY` and `UPDATE_TRUSTED_PUBLIC_KEY`: trusted public keys for the baseline and update signatures, respectively.
- `UPDATE_TEST_BASELINE_SHA256`: the expected SHA-256 of the baseline archive.
- `UPDATE_TEST_SERVICE_PORT`: optional loopback listening port.
- `UPDATE_TEST_TLS_CERT_FILE` and `UPDATE_TEST_TLS_KEY_FILE`: optional HTTPS certificate and private key files for direct loopback TLS. Set both together. For a local test certificate, point the preview's `NODE_EXTRA_CA_CERTS` at that certificate before starting Next.js.
- `UPDATE_TEST_RENDER_CLI`: absolute path to an authenticated Render CLI executable on the test service host.
- `UPDATE_TEST_RENDER_GROUP`: Render sandbox group ID. The CLI workspace must be the workspace that owns this group.
- `UPDATE_TEST_RENDER_IMAGE`: immutable ID of an imported Node image with a shell, npm and GNU timeout.
- `UPDATE_TEST_RENDER_NODE_VERSION`: Node version in that image, used for initial compatibility checks. The runner also checks the actual sandbox version before transfer.

Configure the application with the HTTPS origin in `UPDATE_TEST_SERVICE_URL`, the same `UPDATE_TEST_SERVICE_TOKEN`, and the same pinned `UPDATE_TEST_BASELINE_SHA256`. The application also needs its release trust key. Run one test service process per database. After a restart, it reports interrupted jobs as failed, and any orphaned Render sandbox expires at its 12-minute runtime limit. The service accepts one active job at a time. User-initiated cancellation remains future work.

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
