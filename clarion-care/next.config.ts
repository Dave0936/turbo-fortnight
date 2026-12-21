import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Route groups like "(app)" and segments like "[id]" end up in browser file names, and
  // Cloudflare's static file server redirects such names in a loop for some browsers.
  // Swap the brackets for underscores in every browser file name.
  webpack(config, { isServer, dev }) {
    if (!isServer && !dev && config.output) {
      type Name = string | ((data: { chunk?: { name?: string | null } }, info?: unknown) => string);
      const safe = (orig: Name): Name => (data, info) => {
        const template = typeof orig === "function" ? orig(data, info) : orig;
        const name = data.chunk?.name;
        return name && /[()[\]]/.test(name) ? template.replace("[name]", name.replace(/[()[\]]/g, "_")) : template;
      };
      config.output.filename = safe(config.output.filename);
      config.output.chunkFilename = safe(config.output.chunkFilename);
    }
    return config;
  },
};

export default nextConfig;

// Lets `next dev` use Cloudflare bindings locally. Harmless when none are configured.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
