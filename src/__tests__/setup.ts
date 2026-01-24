// Test environment setup
// JWT_SECRET must be at least 32 characters for security validation
process.env.JWT_SECRET = 'test-jwt-secret-for-unit-tests-only-32chars';
process.env.JWT_EXPIRES_IN = '3600';
process.env.NODE_ENV = 'test';
