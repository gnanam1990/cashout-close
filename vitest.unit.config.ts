import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "unit",
    include: ["tests/unit/**/*.test.ts", "packages/**/*.test.ts", "apps/**/*.test.ts"],
    exclude: ["tests/integration/**", "tests/e2e/**", "**/node_modules/**"],
    environment: "node",
    testTimeout: 10000,
  },
});
