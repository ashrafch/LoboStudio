import type { NextConfig } from "next";
const production = process.env.NODE_ENV === "production";
const config: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  output: process.env.LOBO_STANDALONE === "1" ? "standalone" : undefined,
  experimental: { serverActions: { bodySizeLimit: "9mb" } },
  agentRules: false,
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    const localFrame =
      process.env.LOBO_RAINALDI_LOCAL_FILES === "1" &&
      process.env.LOBO_LOCAL_PREVIEW === "1" &&
      process.env.LOBO_CLIENT_PREVIEW !== "1";
    return [
      {
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'" +
              (production ? "" : " 'unsafe-eval'") +
              "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
          },
        ],
      },
      ...(localFrame
        ? [
            {
              source: "/__rainaldi/frame.html",
              headers: [
                { key: "Cache-Control", value: "no-store" },
                { key: "X-Frame-Options", value: "SAMEORIGIN" },
                {
                  key: "Content-Security-Policy",
                  value:
                    "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' blob:; img-src 'self' blob: data:; style-src 'unsafe-inline'; font-src 'self'; frame-ancestors 'self'; base-uri 'none'",
                },
              ],
            },
            {
              source: "/__rainaldi/frame.js",
              headers: [{ key: "Cache-Control", value: "no-store" }],
            },
          ]
        : []),
    ];
  },
};
export default config;
