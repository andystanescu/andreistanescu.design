# Core test baseline

`scripts/create-core-baseline.mjs` creates a deterministic, **provisional test fixture** for future update-service work. It is not a commercial distribution, an approved release or an independently trusted artifact. It uses an explicit source, configuration and generic SVG asset allowlist; excludes the Services and Insights source and route adapters, exported site content, customer uploads, database files, environment files and installed dependencies; and generates an empty extension registry in the archive. Known portfolio identity strings are replaced only in the generated copy, and the personal lattice feature is disabled there. The existing site's files are not modified.

The source still contains ConScept defaults, starter copy, existing compatibility logic and other product assumptions. The selected generic assets include the existing default brand assets. A separate commercial content, branding, dependency and security review is still required; do not distribute this fixture to buyers as Core.

The ZIP contains a `site/` directory and the matching `.zip.json` describes Core version, no extensions, the SHA-256 of the ZIP, and a per-file inventory. This inventory descriptor is **not signed**. An Ed25519-signed descriptor can be created separately, and `verifySignedBaseline` verifies it against an independently trusted public key and the exact archive bytes. The signed descriptor binds the artifact kind, format, version, size, hash and extension list; the separate inventory is informational and is not authenticated independently. The archive is made from the current working tree, including uncommitted changes, so release provenance and reproducible release tooling remain future work.

To make a fixture, use an unused filename in the repository's `tmp` directory:

```powershell
node scripts/create-core-baseline.mjs tmp/core-baseline-example.zip
```

The output files must not already exist. Unpack into a fresh private workspace and install dependencies from the included lockfile using a trusted package source. The fixture includes neither `node_modules` nor a database. A running candidate needs a separate writable `DATA_DIR` and `UPLOADS_DIR` and its own `PUBLIC_SITE_URL`. It must not point to the live installation's data. The generated Next.js configuration sets its build root to the candidate directory to prevent accidental imports from a parent checkout.

To sign the baseline, use an Ed25519 PKCS#8 PEM private key held outside the repository and customer installations:

```powershell
node scripts/sign-core-baseline.mjs <baseline.zip> <private-key.pem> <signed-descriptor.json>
```

Replace the placeholders with real paths. The signer checks the archive hash against its generated inventory before signing, and refuses to overwrite the output. Protect the private key and provision the matching public key to the test service through an independent trusted channel. Never accept a key sent alongside an untrusted archive. A signature does not establish that a working-tree artifact was reviewed, is compatible with a customer installation, or is safe to execute. Key rotation, revocation and release provenance are not implemented. The consumer must still validate the archive's structure and safe extraction separately; signature verification checks the exact bytes and descriptor, not ZIP entries.

The artifact creator and candidate planner do not execute an update. An isolated build service, sandboxed migration executor, installation mapping implementation and authenticated distribution are still needed before an update test or apply can be trusted.
