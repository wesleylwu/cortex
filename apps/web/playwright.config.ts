import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3181";
export default defineConfig({
  use: { baseURL, channel: "chrome" },
  webServer: {
    command: "node_modules/.bin/next dev -H 127.0.0.1 -p 3181",
    port: 3181,
    env: { NEXT_TELEMETRY_DISABLED: "1" },
  },
});
