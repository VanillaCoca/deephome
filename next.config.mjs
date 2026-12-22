/** @type {import('next').NextConfig} */
const nextConfig = {
  // The market files are read when a page asks for one, so the server needs them next to its code.
  outputFileTracingIncludes: { "/*": ["./public/markets/*.json"] },
  // On a laptop a build should leave room for everything else.
  experimental: process.env.VERCEL || process.env.CI ? {} : { cpus: 4 },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cdn.repliers.io" },
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "fastly.picsum.photos" },
    ],
  },
};

export default nextConfig;
