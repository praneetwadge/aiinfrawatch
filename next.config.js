/** @type {import('next').NextConfig} */
const publicApiHeaders = [
  { key: "Access-Control-Allow-Origin", value: "*" },
  { key: "Access-Control-Allow-Methods", value: "GET, OPTIONS" },
  { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization" },
];

const nextConfig = {
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    // Only the read-only public data APIs are open cross-origin. Form and upload
    // routes stay same-origin.
    return ["/api/gpu-prices", "/api/providers"].map(source => ({ source, headers: publicApiHeaders }));
  },
  async redirects() {
    return [
      { source: "/cost-audit", destination: "/#audit", permanent: true },
      { source: "/pricing", destination: "/", permanent: true },
      { source: "/load-balancer", destination: "/", permanent: true },
      { source: "/research", destination: "/market-data", permanent: true },
    ];
  },
};
module.exports = nextConfig;
