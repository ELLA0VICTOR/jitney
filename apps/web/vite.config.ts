import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  envPrefix: "PUBLIC_",
  envDir: fileURLToPath(new URL("../..", import.meta.url)),
  resolve: { dedupe: ["@stellar/stellar-sdk", "react", "react-dom"] },
  build: { license: { fileName: "third-party-licenses.txt" } },
});
