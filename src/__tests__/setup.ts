import "reflect-metadata";

// Set test environment variables
process.env.JWT_SECRET = "test-jwt-secret-for-integration-tests";
process.env.JWT_REFRESH_SECRET = "test-jwt-refresh-secret-for-integration-tests";
process.env.JWT_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_IN = "7d";
