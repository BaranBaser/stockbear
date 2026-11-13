import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Unit tests run handlers locally; the Start build plugin would rewrite them
// into HTTP RPC stubs before Vitest can apply transport mocks.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
