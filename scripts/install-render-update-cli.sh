#!/usr/bin/env bash
set -euo pipefail

version=2.45.0
checksum=376a8d260e2ca94f7c809c0360644477ba8ff4f9c2582eb8723109e6ddd6a860
asset="cli_${version}_linux_amd64.zip"
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
curl --fail --silent --show-error --location --max-time 60 \
  "https://github.com/render-oss/cli/releases/download/v${version}/${asset}" \
  --output "$scratch/$asset"
printf '%s  %s\n' "$checksum" "$scratch/$asset" | sha256sum --check
unzip -q "$scratch/$asset" -d "$scratch"
binary="$scratch/cli_v${version}"
if [[ ! -f "$binary" ]]; then
  printf 'Expected Render CLI executable missing from %s\n' "$asset" >&2
  exit 1
fi
mkdir -p bin
install -m 0755 "$binary" bin/render
DO_NOT_TRACK=1 bin/render --version
