import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import "./test-env.ts";

export default defineConfig({
  test: {
    environment: "node",
    env: { NEXT_PUBLIC_E2E_FAST_CRYPTO: "1" },
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      exclude: ["**/index.ts", "src/types/**"]
    }
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./vitest.server-only.ts", import.meta.url)
      )
    }
  }
});
