import { defineConfig } from 'vitest/config';

export default defineConfig({
  ssr: {
    noExternal: ['@podverse/org-react-web'],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
