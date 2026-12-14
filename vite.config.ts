import { defineConfig } from "vitest/config";

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === "true" ? "/AlgoPace/" : "/",
  server: { host: "127.0.0.1" },
  test: { environment: "node" },
});
