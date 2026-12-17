import tsPlugin from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";
import nextConfig from "eslint-config-next";
import checkFile from "eslint-plugin-check-file";

const eslintConfig = [
  ...nextConfig,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: {
      "check-file": checkFile,
      "@typescript-eslint": tsPlugin
    },
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: true,
        tsconfigRootDir: process.cwd()
      }
    },
    rules: {
      "react-hooks/exhaustive-deps": "error",
      "@typescript-eslint/no-deprecated": "error",
      "check-file/filename-naming-convention": [
        "error",
        {
          "src/**/*.{ts,tsx,js,jsx,css,scss,sass,sql,svg,json,md,yml,yaml}":
            "KEBAB_CASE",
          ".github/ISSUE_TEMPLATE/*.{md,yml,yaml}": "KEBAB_CASE"
        },
        {
          ignoreMiddleExtensions: true
        }
      ],
      "check-file/folder-naming-convention": [
        "error",
        {
          "src/**/!(__tests__)": "KEBAB_CASE",
          "public/**": "KEBAB_CASE"
        }
      ]
    }
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "playwright-report/**",
      "test-results/**",
      "**/*.css"
    ]
  }
];

export default eslintConfig;
