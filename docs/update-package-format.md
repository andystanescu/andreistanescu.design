# Update package format, version 1

This is a **provisional format**, not a commercial release or an installer. It lets a release operator create an authenticated sample artifact from a separately prepared staging directory. No update is applied by this tool. Core and extension distribution, migration execution, installation, rollback and hosting are not implemented by this format.

## Contents

The ZIP contains `manifest.json` and regular files under `payload/app/`, `payload/extensions/` and `payload/migrations/`. The staged directory passed to the tool contains the three optional folders directly, without a `payload` folder. The contents must be deliberately selected release files, not a copy of the live installation. At least one file is required. There may be at most 2,000 files and the final ZIP may not exceed 50 MiB. ZIP entries are stored without compression.

The tool rejects symlinks, unknown top-level folders, case-insensitive path collisions, unsafe path segments, environment files, private-key files, database files and common local data, dependency and upload directories. These checks reduce accidental inclusion; they cannot detect every secret inside a permitted file. Review the complete staged contents before signing. A stricter draft mapping for a test candidate is defined in [update-candidate-contract.md](update-candidate-contract.md); packaging or signature validation alone does not prove a package satisfies that mapping.

`manifest.json` is a JSON envelope with base64url `payload` and `signature` fields. The payload is the exact UTF-8 JSON bytes signed with Ed25519. New ZIPs use `format: 2`, `version`, `minimumNode`, `minimumCore`, `supportedCoreVersions`, and a `files` array with the relative path, byte size, and SHA-256 hash of every payload file. Versions use numeric `MAJOR.MINOR.PATCH`. The supported list contains unique exact installed versions. Its lowest version must equal `minimumCore`, and each listed version must be older than the target. Existing format 1 ZIPs are accepted only from their declared `minimumCore`. The installed Node version must meet `minimumNode`.

The companion `<output.zip>.release.json` is an independently signed release descriptor accepted by `verifyReleaseManifest`. Its payload includes the version, HTTPS package URL, SHA-256 and size of the complete ZIP, and release notes. `validateUpdatePackage` verifies the internal signature and every file without extracting it; when a release envelope is supplied, it also verifies the descriptor, ZIP size and hash, and version match. It rejects unsafe paths, duplicate or conflicting entries, links, unsupported compression and oversized archives. A ZIP or descriptor signed by an untrusted key must never be installed. Installation and safe extraction are not yet implemented; a future installer must use the validator and maintain those guarantees through extraction.

## Validate an uploaded package

Configure `UPDATE_TRUSTED_PUBLIC_KEY` on the server with the trusted Ed25519 public key in PEM format. For a single-line environment variable, encode the line breaks as `\n`. Restart the server after changing its environment. Only configure a key obtained through a trusted channel; never configure a private key on the site. The Extensions page reports when the key is missing or invalid.

An authenticated administrator can choose or drop a ZIP on the Extensions page. The server validates it against the configured key, the installed application version and the running Node version before staging it. One package at a time is kept in `DATA_DIR/update-staging` (or `data/update-staging` by default), outside the public directory. The application stores a random identifier and checksum in the settings database, rechecks the package when it is reviewed, and removes it when discarded. Configure `DATA_DIR` as private persistent storage if staged packages must survive restarts. An interrupted staging operation may leave an unreferenced private file; it is never treated as a valid staged package. Testing, extraction and installation are not implemented. Reverse proxies and hosting providers must permit request bodies up to 50 MiB for the full size limit to be usable.

The requirements and current limitations for the separate test service are documented in [update-test-isolation.md](update-test-isolation.md).

## Create an artifact

Provide an Ed25519 PKCS#8 PEM private key **outside** the staging directory and outside the repository. Do not put production signing keys in Git or on a customer installation. Provision the corresponding public key through a separate trusted channel; key rotation and revocation are future work.

Create metadata outside the staging directory:

```json
{ "format": 2, "version": "2.4.0", "minimumNode": "22.13.0", "minimumCore": "2.3.0", "supportedCoreVersions": ["2.3.0", "2.3.2"], "notes": ["Example release"] }
```

Run:

```powershell
node scripts/create-update-package.mjs <staged-directory> <metadata.json> <private-key.pem> <https-package-url> <output.zip>
```

Replace each placeholder with a real path or URL. The output must be outside the staging directory and neither output file may already exist. The URL is embedded in the signed descriptor; this tool does not publish it. Automated tests generate temporary keys and a sample package, check both signatures and the ZIP digest, and discard the sample afterward.
