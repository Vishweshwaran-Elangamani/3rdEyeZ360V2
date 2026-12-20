import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import prettierConfig from "eslint-config-prettier";

export default defineConfig([
  globalIgnores(["dist/**", "build/**", "node_modules/**"]),
  {
    files: ["renderer/**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: {
        window: "readonly",
        document: "readonly",
        navigator: "readonly",
        localStorage: "readonly",
        sessionStorage: "readonly",
        console: "readonly",
        fetch: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
        setInterval: "readonly",
        clearInterval: "readonly",
        requestAnimationFrame: "readonly",
        cancelAnimationFrame: "readonly",
        URL: "readonly",
        Blob: "readonly",
        File: "readonly",
        FileReader: "readonly",
        FormData: "readonly",
        MediaStream: "readonly",
        MediaRecorder: "readonly",
        RTCPeerConnection: "readonly",
        ResizeObserver: "readonly",
        CustomEvent: "readonly",
        Image: "readonly",
        HTMLMediaElement: "readonly",
        performance: "readonly",
      },
    },
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^React$" }],
      "no-empty": ["error", { allowEmptyCatch: false }],
      "max-lines": ["warn", { max: 350, skipBlankLines: true, skipComments: true }],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='style'] > JSXExpressionContainer > ObjectExpression > Property:not([key.type='Literal'][key.value=/^--/])",
          message:
            "Static inline style properties are prohibited (CSP compliance). Use external CSS classes or CSS custom properties ('--var').",
        },
        {
          selector: "AssignmentExpression[left.object.property.name='style']",
          message: "Direct DOM style mutations (el.style.* = ...) are prohibited. Toggle semantic CSS classes instead.",
        },
      ],
    },
  },
  prettierConfig,
]);
