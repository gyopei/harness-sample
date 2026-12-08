import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": process.env.API_ORIGIN ?? "http://localhost:3000",
    },
  },
  test: {
    // E2E は Playwright で流す（just e2e）
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
});
