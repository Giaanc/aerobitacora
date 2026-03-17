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
    }
  }
);
