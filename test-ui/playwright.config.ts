import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './',
    testMatch: '**/*.spec.ts',
    timeout: 30000,
    retries: 1,
    use: {
        baseURL: 'http://localhost:9002',
        extraHTTPHeaders: {
            'Content-Type': 'application/json',
        },
    },
    reporter: [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]],
});
