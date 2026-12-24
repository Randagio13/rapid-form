import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'specs/browser/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html']
    }
  },
  plugins: [react()],
  esbuild: { target: 'es2022' }
});
