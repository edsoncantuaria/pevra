import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e', timeout: 90_000, workers: 1,
  use: { locale: 'pt-BR', baseURL: process.env.PEVRA_URL || 'http://127.0.0.1:8871' },
  webServer: process.env.PEVRA_URL ? undefined : {
    command: 'npm run build && npx wrangler d1 migrations apply pevra-db --local && npx wrangler dev --local --port 8871',
    url: 'http://127.0.0.1:8871/api/health', timeout: 120_000, reuseExistingServer: true,
  },
});
