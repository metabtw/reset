import { defineConfig } from '@playwright/test'

const baseURL=process.env.RESET_TEST_URL??'http://localhost:3000'
export default defineConfig({
  testDir:'./tests',testMatch:'*.spec.ts',workers:1,
  use:{baseURL,headless:true,launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}},
  webServer:process.env.RESET_TEST_URL?undefined:{command:'npm run start -- --hostname 0.0.0.0',url:baseURL,reuseExistingServer:true,env:{RESET_ENABLE_DEMO:'1'}},
})
