import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import turboConfig from 'eslint-config-turbo/flat'

const eslintConfig = defineConfig([
  ...nextVitals,
  ...turboConfig,
  eslintConfigPrettier,
  {
    // eslint-plugin-react-hooks 7.1 finds more of these than 7.0 did. They are
    // worth cleaning up, but none of them is new, so they don't fail the lint.
    rules: {
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn'
    }
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    '**/.next/**',
    '**/out/**',
    '**/dist/**',
    '**/build/**',
    '**/coverage/**',
    '**/next-env.d.ts',
    '**/.outstatic/**'
  ])
])

export default eslintConfig
