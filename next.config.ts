import type { NextConfig } from "next";

// Every page reads the local database at request time, so nothing is prerendered.
const nextConfig: NextConfig = { devIndicators: false };

export default nextConfig;
