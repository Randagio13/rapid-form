import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// Real browsers and real clicks: jsdom misses how a trusted submit runs
// listeners, microtasks and requestSubmit (the 5.2.1 and 6.0.0 bugs).
export default defineConfig({
  test: {
    include: ['specs/browser/**/*.spec.tsx'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [
        { browser: 'chromium' },
        { browser: 'firefox' },
        { browser: 'webkit' }
      ]
    }
  },
  plugins: [react()]
});
