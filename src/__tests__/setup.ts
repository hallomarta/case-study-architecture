import 'reflect-metadata';

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.DATABASE_NAME = 'case_study_test_db';
process.env.JWT_SECRET = 'test-secret-key';
process.env.JWT_EXPIRES_IN = '15m';

// Suppress console warnings during tests (since we set all env vars)
const originalWarn = console.warn;
console.warn = (...args: any[]) => {
    // Suppress JWT warnings since we're setting env vars explicitly
    if (args[0]?.includes('JWT_SECRET') || args[0]?.includes('JWT_REFRESH_SECRET')) {
        return;
    }
    originalWarn(...args);
};

