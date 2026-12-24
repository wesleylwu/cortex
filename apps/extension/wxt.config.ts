import { defineConfig } from "wxt";
export default defineConfig({
  outDir: process.env.WXT_FIXTURE === "1" ? ".output/fixture" : ".output",
  manifest: {
    name: "Cortex",
    version: "0.0.1",
    host_permissions: [
      "http://localhost/*",
      "https://elearn.ucr.edu/*",
      "http://127.0.0.1/*",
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
