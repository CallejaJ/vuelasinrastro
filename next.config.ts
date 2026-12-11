import type { NextConfig } from "next";

// No static export: searches, price checks and alert rules run as server actions
// because the API keys and the database must stay on the server.
const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
