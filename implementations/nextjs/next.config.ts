import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components (enabled by create-next-app) is turned off: every page depends on the
  // session cookie, so nothing is prerenderable, and its route-level <Activity> keeps
  // previous pages mounted (hidden) after navigation, which the shared E2E selectors count.
  // See FRICTIONS.md (F6, F7).
  cacheComponents: false,
};

export default nextConfig;
