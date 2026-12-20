#!/usr/bin/env bash
set -euo pipefail

: "${RENDER_API_KEY:?Configure the scoped Render API key}"
: "${UPDATE_TEST_RENDER_WORKSPACE:?Configure the Render workspace}"
export DO_NOT_TRACK=1
export UPDATE_TEST_RENDER_CLI="$PWD/bin/render"
"$UPDATE_TEST_RENDER_CLI" workspace set "$UPDATE_TEST_RENDER_WORKSPACE" --output json >/dev/null
exec node --experimental-strip-types --experimental-sqlite scripts/update-test-service.mjs
