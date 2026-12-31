import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
export default defineConfig([
  ...next,
  ...typescript,
  // The standalone WebGL viewer serves static HTML through nginx.
  {
    files: ["demos/rainaldi/**/*.tsx"],
    rules: {
      "@next/next/no-html-link-for-pages": "off",
      "@next/next/no-img-element": "off",
    },
  },
  globalIgnores([
    ".agents/**",
    ".claude/**",
    ".codex/**",
    ".next/**",
    "out/**",
    "asset/**",
    "assets/**",
    "demos/rainaldi/dist/**",
    "next-env.d.ts",
    "LoboStudio_Codex_Kit_v0.1/**",
    "_archive/**",
    "playwright-report/**",
  ]),
]);
