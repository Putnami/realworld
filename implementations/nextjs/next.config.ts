import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // create-next-app enables `cacheComponents` and `partialPrefetching` by default. They are
  // turned off here: with Cache Components, pages you leave stay in the DOM (hidden by React
  // <Activity>), which duplicates forms, links and headings and breaks the selector contract
  // of the shared E2E suite. See FRICTIONS.md (F8). Every page here is per-request anyway.
  cacheComponents: false,
};

export default nextConfig;
