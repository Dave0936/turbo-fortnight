import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// `vite` runs the SPA and the Hono Worker together in the workerd runtime,
// so local dev behaves like production on Cloudflare.
export default defineConfig(({ mode }) => ({
  plugins: mode === "test" ? [react()] : [react(), cloudflare()],
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
}));
