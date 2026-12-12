import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// PWA registration is opt-in via VITE_STOCKBEAR_PWA.
export default defineConfig({
  tanstackStart: { server: { entry: "server" } },
});
