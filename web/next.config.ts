import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

/**
 * Next.js configuration.
 *
 * `withPayload` wires Payload's admin into the build (bundling and server-only externals).
 * `output: "standalone"` is gone: only the Docker `web` container used it, and `next start`
 * does not support it (ALEF-016 plan). `NEXT_DIST_DIR` lets the e2e and budget runs build into
 * their own folder, so they never overwrite the build a running `npm run dev` is using.
 */
const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  /**
   * Nothing on the site is indexable until launch is approved (invariant 9, DEC-008). The page
   * metadata says noindex; this header says it for every path, which also covers photo files.
   */
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
  // Inlines the small stylesheet into each page's HTML: one less round trip before the first paint.
  // Measured on the home page (mobile throttling): LCP 2.6 s with a linked stylesheet, 1.0 to 2.0 s inlined.
  experimental: { inlineCss: true },
  /**
   * The old enquiry form posts to `/legacy-api/leads`, and this forwards it to the Spring API. The
   * browser cannot call Spring directly: Spring allows cross-origin requests only on `/api/admin/**`.
   * ALEF-017 deletes the form, this rewrite and the Spring API.
   */
  async rewrites() {
    return [{ source: "/legacy-api/leads", destination: `${process.env.API_BASE_URL || "http://localhost:8080"}/api/leads` }];
  },
};

export default withPayload(nextConfig);
