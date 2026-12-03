import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    externalDir: true,
  },
  serverExternalPackages: ["pg", "argon2"],
};

export default nextConfig;
