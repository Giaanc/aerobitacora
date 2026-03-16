import baseConfig from "@aerobitacora/config/eslint/base";
import tseslint from "typescript-eslint";
import globals from "globals";

export default tseslint.config(
  ...baseConfig,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node
      }
    },
    rules: {
      "no-console": "warn"
    }
  },
  {
    // React Native platform-specific files use require() for conditional native module loading
    files: ["src/lib/sqlite-logbook-repository.ts", "src/lib/token-storage.ts"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/consistent-type-imports": "off"
    }
  }
);
