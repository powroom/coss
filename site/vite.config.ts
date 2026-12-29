import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

// The Worker (cloudflare.config.ts) with the built site as its static files.
// The browser code has a config of its own, vite.client.config.ts.
export default defineConfig({
  plugins: [cloudflare()],
  publicDir: "_site",
});
