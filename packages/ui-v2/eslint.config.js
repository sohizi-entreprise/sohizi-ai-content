import { defineConfig } from "@sohizi/eslint-config/react"

export default defineConfig([
  {
    ignores: ["eslint.config.js"],
  },
  {
    rules: {
      "max-lines": ["error", { max: 600 }],
    },
  },
])
