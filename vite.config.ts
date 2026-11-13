import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Online beta: PWA remains disabled until verified in a supported browser.
export default defineConfig({
  tanstackStart: { server: { entry: "server" } },
});
