import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";

// Formatting and linting for the whole repository. The site's builds have
// configs of their own in site/.
export default defineConfig({
  fmt: {
    printWidth: 80,
    ignorePatterns: [
      "registry/**",
      "registry.json",
      "public/**",
      "site/_site/**",
      "site/generated/**",
      "site/.cloudflare/**",
      // scripts/format-markup.mjs formats markup.
      "**/*.{html,md,mdx,njk}",
    ],
  },
  lint: {
    options: { typeAware: true, typeCheck: true },
    extends: [cloudflare],
    env: cloudflare.env,
    ignorePatterns: [
      ...cloudflare.ignorePatterns,
      "site/_site/**",
      "site/generated/**",
      "site/.cloudflare/**",
    ],
    rules: {
      curly: "off",
      "typescript/array-type": "off",
      "import/no-namespace": "off",
      "import/consistent-type-specifier-style": "off",
      "unicorn/prefer-string-replace-all": "off",
      "unicorn/prefer-at": "off",
      "unicorn/consistent-function-scoping": "off",
      "unicorn/numeric-separators-style": "off",
      "quality/no-conditional-empty-object-spread": "off",
      "quality/no-known-value-widening": "off",
      "quality/no-unsafe-dictionary-type": "off",
      "no-console": "off",
    },
    overrides: [
      {
        // Vanilla DOM and UI SDK element boundaries: event targets, custom
        // element instances and JSON payloads are cast at their parse points.
        files: ["site/client/**", "site/lib/**"],
        rules: {
          "typescript/no-unsafe-type-assertion": "off",
          "@nkzw/no-instanceof": "off",
        },
      },
    ],
  },
});
