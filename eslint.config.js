import baseConfig from '../shared/configs/eslint.config.js';

export default [
  ...baseConfig,
  {
    files: ["src/**/*.ts", "*.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-empty-interface": "off",
      "no-console": "off"
    }
  },
  {
    ignores: [
      "dist/**",
      "build/**", 
      "node_modules/**",
      "*.config.js",
      "*.config.mjs",
      "coverage/**",
      ".env*",
      "examples/**"
    ]
  }
];