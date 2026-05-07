import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
  },
  resolve: {
    alias: {
      '@app': resolve(__dirname, 'src/app'),
      '@environments': resolve(__dirname, 'src/environments'),
    },
  },
});
