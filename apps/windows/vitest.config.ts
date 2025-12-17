import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    // Load our test setup to polyfill browser APIs and mocks
    setupFiles: ['./test.setup.ts'],
  },
});
