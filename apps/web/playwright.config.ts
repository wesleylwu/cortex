import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3181";
export default defineConfig({
  use: { baseURL, channel: "chrome" },
  webServer: [
    { command: "node auth-fixture.mjs", port: 3182 },
    {
      command: "node_modules/.bin/next dev -H 127.0.0.1 -p 3181",
      port: 3181,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3182",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-test-key",
        SUPABASE_SECRET_KEY: "secret-test-key",
        CORTEX_PILOT_IDS: [0, 1, 2]
          .map((i) => `11111111-1111-4111-8111-11111111111${i}`)
          .join(","),
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
