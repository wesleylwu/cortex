import pilots from "./pilot-fixture.json";
import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3181";
export default defineConfig({
  use: { baseURL, channel: "chrome" },
  webServer: [
    {
      command: "cd ../api && uv run python fixture_server.py",
      port: 18743,
      env: { CORTEX_WEB_SECRET: "test-only" },
    },
    { command: "node auth-fixture.mjs", port: 3182 },
    {
      command:
        "node_modules/.bin/next build && node_modules/.bin/next start -H 127.0.0.1 -p 3181",
      port: 3181,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3182",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-test-key",
        SUPABASE_SECRET_KEY: "secret-test-key",
        CORTEX_PILOT_IDS: Object.values(pilots).join(","),
        CORTEX_WEB_SECRET: "test-only",
        CORTEX_API_PORT: "18743",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
