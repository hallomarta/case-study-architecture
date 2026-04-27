import { execSync } from 'child_process';
import path from 'path';

describe('Docker Compose Configuration', () => {
    it('should be a valid docker-compose file', () => {
        try {
            const projectRoot = path.resolve(__dirname, '..');
            execSync('docker-compose config', {
                cwd: projectRoot,
                stdio: 'pipe',
                env: {
                    ...process.env,
                    POSTGRES_DB: 'test_db',
                    POSTGRES_USER: 'test_user',
                    POSTGRES_PASSWORD: 'test_password',
                    JWT_SECRET: 'test_secret',
                    JWT_REFRESH_SECRET: 'test_refresh_secret',
                },
            });
        } catch (error) {
            // If docker-compose is not installed in the environment, we might want to skip this test
            // instead of failing it, but for this task I'll assume it's available or should be checked.
            if (error instanceof Error && error.message.includes('not found')) {
                console.warn(
                    'docker-compose not found, skipping rendering test'
                );
                return;
            }
            throw error;
        }
    });

    it('should correctly render environment variables in the config', () => {
        try {
            const projectRoot = path.resolve(__dirname, '..');
            const output = execSync('docker-compose config', {
                cwd: projectRoot,
                stdio: 'pipe',
                env: {
                    ...process.env,
                    POSTGRES_DB: 'rendered_db',
                    JWT_SECRET: 'rendered_secret',
                },
            }).toString();

            expect(output).toContain('rendered_db');
            expect(output).toContain('rendered_secret');
        } catch (error) {
            if (error instanceof Error && error.message.includes('not found')) {
                return;
            }
            throw error;
        }
    });
});
