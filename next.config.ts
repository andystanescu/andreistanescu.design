import type { NextConfig, SizeLimit } from "next";

const configuredImportLimit = process.env.CONTENT_IMPORT_MAX_BODY_SIZE?.trim();
const contentImportMaxBodySize: SizeLimit = configuredImportLimit && /^\d+(?:\.\d+)?[kKmMgG][bB]$/.test(configuredImportLimit)
  ? configuredImportLimit as SizeLimit
  : "50mb";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer"],
  ...(process.env.UPDATE_TEST_FIXTURE_PREVIEW === "1" ? { distDir: ".next/update-test-fixture" } : {}),
  outputFileTracingIncludes: {
    "/api/**/cv/pdf": ["./node_modules/@expo-google-fonts/*/{400Regular,500Medium,600SemiBold}/*.ttf"],
    "/api/cv/pdf": ["./node_modules/@expo-google-fonts/*/{400Regular,500Medium,600SemiBold}/*.ttf"],
    "/admin/design-system/*": ["./src/components/**/*.{ts,tsx,css}", "./src/app/**/*.{ts,tsx,css}", "./src/modules/**/*.{ts,tsx,css}", "./packages/core-domain/src/themePalette.ts", "./public/assets/lattice/*.svg"],
    "/admin/design-system": ["./public/assets/lattice/*.svg"],
  },
  experimental: {
    // Content exports include base64-encoded uploaded assets. The default
    // 10 MB proxy buffer can truncate those multipart imports before the
    // route handler receives them. Hosts can raise this temporarily for a
    // large recovery import without requiring another code change.
    proxyClientMaxBodySize: contentImportMaxBodySize,
  },
};

export default nextConfig;
