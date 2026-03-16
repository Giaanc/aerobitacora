import baseConfig from "@aerobitacora/config/eslint/base";
import tseslint from "typescript-eslint";
import globals from "globals";
import pluginNext from "@next/eslint-plugin-next";
import pluginReact from "eslint-plugin-react";
import pluginReactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  ...baseConfig,
  {
    plugins: {
      "@next/next": pluginNext,
      react: pluginReact,
      "react-hooks": pluginReactHooks,
    },
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node
      }
    },
    rules: {
      // Next.js core-web-vitals rules
      "@next/next/no-html-link-for-pages": "error",
      "@next/next/no-img-element": "warn",
      "@next/next/no-sync-scripts": "error",
      // React rules
      "react/jsx-key": "error",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      // Next.js App Router: server components use default exports
      "import/no-anonymous-default-export": "off",
      // Allow console in React components for dev logging
      "no-console": "warn"
    }
  },
  {
    files: ["**/*.test.ts", "**/*.spec.ts", "playwright/**"],
    rules: {
      "no-console": "off",
      "@typescript-eslint/no-explicit-any": "off"
    }
  }
);
