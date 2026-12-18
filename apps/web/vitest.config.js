import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Fixed test values, so tests never depend on a developer's apps/web/.env.
    env: {
      VITE_API_URL: '',
    },
  },
});
