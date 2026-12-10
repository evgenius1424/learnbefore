import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite-plus'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  worker: { format: 'es' },
  test: { testTimeout: 60_000 },
  lint: {
    ignorePatterns: ['dist/**', 'public/**', 'parity/**', 'src/components/ui/**', 'src/components/liquid-glass/**'],
    plugins: ['typescript', 'react', 'react-perf', 'jsx-a11y', 'import', 'oxc', 'unicorn', 'promise'],
    options: { typeAware: true, typeCheck: true },
    rules: {
      'typescript/no-misused-spread': 'off',
      'typescript/unbound-method': 'off',
      'import/default': 'off',
      'jsx-a11y/label-has-associated-control': ['warn', { controlComponents: ['Textarea'] }],
      'jsx-a11y/no-noninteractive-element-interactions': ['warn', { handlers: ['onClick', 'onMouseDown', 'onMouseUp', 'onKeyPress', 'onKeyDown', 'onKeyUp'] }],
    },
  },
  staged: {
    '*': 'vp check --fix',
  },
  fmt: {
    singleQuote: true,
    semi: false,
    printWidth: 160,
    ignorePatterns: ['public/**', 'parity/*/golden/**', 'tests/books/**', 'src/components/liquid-glass/**'],
  },
})
