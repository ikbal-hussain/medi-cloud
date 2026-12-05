import { defineConfig } from 'vitest/config';

// Unit tests for the web app's own logic. The browser tests in e2e/ run with Playwright (npm run test:e2e).
export default defineConfig({
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'node' },
});
