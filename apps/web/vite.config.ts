import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { NAME, SITE } from "../../packages/core/src/name.ts";

/** The product's name and address are written once, in packages/core. */
const names: Plugin = {
  name: "names",
  transformIndexHtml: (html) => html.replaceAll("%NAME%", NAME).replaceAll("%SITE%", SITE),
};

export default defineConfig({
  plugins: [names],
  envPrefix: "PUBLIC_",
  envDir: fileURLToPath(new URL("../..", import.meta.url)),
  resolve: { dedupe: ["@stellar/stellar-sdk", "react", "react-dom"] },
  build: { license: { fileName: "third-party-licenses.txt" } },
});
