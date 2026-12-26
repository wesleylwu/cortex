import { defineConfig } from "wxt";
const hosted = process.env.WXT_FIXTURE === "1" ? undefined : process.env.WXT_WEBSITE_ORIGIN;
if (hosted !== undefined && !/^https:\/\/[a-z0-9.-]+$/.test(hosted))
  throw new Error("Use a bare HTTPS website origin");
const origin = hosted ?? (process.env.WXT_FIXTURE === "1"
  ? "http://127.0.0.1:3181"
  : "http://localhost:3000");

export default defineConfig({
  vite: () => ({
    define: { __CORTEX_ACCOUNT_URL__: JSON.stringify(origin + "/account") },
  }),
  outDir: process.env.WXT_FIXTURE === "1" ? ".output/fixture" : ".output",
  manifest: {
    name: "Cortex",
    version: "0.0.1",
    host_permissions: [
      ...(hosted ? [hosted + "/*"] : ["http://localhost/*", "http://127.0.0.1/*"]),
      "https://elearn.ucr.edu/*",
    ],
    optional_host_permissions: [
      "https://docs.google.com/*",
      "https://*.googleusercontent.com/*",
      "https://*.instructureusercontent.com/*",
    ],
    permissions: ["sidePanel", "storage", "scripting"],
    description: "Study from your Canvas materials",
  },
});
