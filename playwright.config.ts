import { defineConfig } from '@playwright/test';

const deployed = process.env.VIDCOMP_URL;
const baseURL = deployed ?? 'http://127.0.0.1:4187/vidcomp/';

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  use: { baseURL },
  webServer: deployed
    ? undefined
    : {
        command: 'bun run build && bun run preview --host 127.0.0.1 --port 4187 --strictPort',
        url: baseURL
      }
});
