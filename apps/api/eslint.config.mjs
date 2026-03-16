import baseConfig from "@aerobitacora/config/eslint/base";
import tseslint from "typescript-eslint";
import globals from "globals";

export default tseslint.config(
  ...baseConfig,
  {
    languageOptions: {
      globals: {
        ...globals.node
      }
    },
    rules: {
      // NestJS decorators produce this pattern — expected
      "@typescript-eslint/no-extraneous-class": "off",
      // NestJS uses empty constructors for injection
      "no-useless-constructor": "off",
      // NestJS DI uses class references as runtime tokens — type-only imports would break DI
      "@typescript-eslint/consistent-type-imports": "off"
    }
  },
  {
    files: ["test/**/*.ts"],
    rules: {
      "no-console": "off",
      "@typescript-eslint/no-explicit-any": "off"
    }
  }
);
