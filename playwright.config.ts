import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:8765', acceptDownloads: true, launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {} },
  webServer: { command: 'python3 -m http.server 8765 --bind 127.0.0.1 --directory dist', url: 'http://127.0.0.1:8765', reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { viewport: {width:1280,height:900} } },
    { name: 'mobile', use: { viewport: {width:390,height:844}, isMobile:true, hasTouch:true } },
  ],
});
