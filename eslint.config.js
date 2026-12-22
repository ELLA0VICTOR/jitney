import js from "@eslint/js";
import hooks from "eslint-plugin-react-hooks";
import globals from "globals";
import ts from "typescript-eslint";

export default ts.config(
  { ignores: ["**/dist/", "target/", "maven-kit/", "packages/bindings/*.ts", "scripts/seal-page/", ".vercel/"] },
  js.configs.recommended,
  { files: ["scripts/**/*.{js,mjs}", "*.js"], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [ts.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      // Counts and amounts go into text all the time.
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/no-confusing-void-expression": "off",
      // A flag that a clean-up function changes looks constant to this rule.
      "@typescript-eslint/no-unnecessary-condition": "off",
      // Signers and tests fill interfaces that are asynchronous for others.
      "@typescript-eslint/require-await": "off",
    },
  },
  { files: ["apps/web/**/*.{ts,tsx}"], extends: [hooks.configs.flat.recommended] },
);
