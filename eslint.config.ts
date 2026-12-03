import tseslint from "typescript-eslint";
import vue from "eslint-plugin-vue";

const HOUSE_RULES = [
  { selector: "ArrowFunctionExpression", message: "Use a named function." },
  { selector: "ConditionalExpression", message: "Use if/else." }
];

export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**", "web/public/**", "data/**", "tests/**/*.mjs", "*.config.*"] },
  ...tseslint.configs.recommended,
  ...vue.configs["flat/recommended"],
  {
    files: ["web/src/**/*.ts", "web/src/**/*.vue", "tools/*.ts", "tests/**/*.ts"],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
    rules: {
      "no-restricted-syntax": ["error", ...HOUSE_RULES],
      "func-names": ["error", "always"],
      "vue/max-attributes-per-line": "off",
      "vue/singleline-html-element-content-newline": "off",
      "vue/html-self-closing": "off",
      "vue/multi-word-component-names": "off"
    }
  }
);
