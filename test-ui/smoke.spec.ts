import { test, expect } from '@playwright/test';

/**
 * Smoke tests for the User Authentication Service.
 * These tests validate the full user lifecycle:
 *   1. Health check
 *   2. User registration
 *   3. Duplicate registration rejection
 *   4. Login with valid credentials
 *   5. Login with invalid credentials
 *   6. Get profile (authenticated)
 *   7. Update profile (authenticated)
 *   8. Unauthenticated access is rejected
 */

const API_BASE = '/api';
const TEST_USER = {
    email: `smoke-test-${Date.now()}@example.com`,
    password: 'SmokeTest1',
    firstName: 'Smoke',
    lastName: 'Tester',
};
let jwtToken: string;

test.describe.serial('User Authentication Service - Smoke Tests', () => {
    test('1 - Health check endpoint responds', async ({ request }) => {
        const response = await request.get(`${API_BASE}/health-check`);
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body.message).toBe('Service is up and running');
    });

    test('2 - Register a new user', async ({ request }) => {
        const response = await request.post(`${API_BASE}/users/register`, {
            data: TEST_USER,
        });
        expect(response.status()).toBe(201);
        const body = await response.json();
        expect(body.email).toBe(TEST_USER.email);
        expect(body.firstName).toBe(TEST_USER.firstName);
        expect(body.lastName).toBe(TEST_USER.lastName);
        expect(body.id).toBeDefined();
        // Password must NOT be returned
        expect(body.password).toBeUndefined();
    });

    test('3 - Duplicate registration is rejected', async ({ request }) => {
        const response = await request.post(`${API_BASE}/users/register`, {
            data: TEST_USER,
        });
        expect(response.status()).toBe(409);
        const body = await response.json();
        expect(body.error).toContain('Registration failed');
    });

    test('4 - Registration with weak password is rejected', async ({
        request,
    }) => {
        const response = await request.post(`${API_BASE}/users/register`, {
            data: {
                email: 'weak-pw@example.com',
                password: 'short',
                firstName: 'Bad',
                lastName: 'Password',
            },
        });
        expect(response.status()).toBe(400);
    });

    test('5 - Login with valid credentials', async ({ request }) => {
        const response = await request.post(`${API_BASE}/users/login`, {
            data: {
                email: TEST_USER.email,
                password: TEST_USER.password,
            },
        });
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body.token).toBeDefined();
        expect(body.expiresIn).toBeDefined();
        jwtToken = body.token;
    });

    test('6 - Login with invalid credentials is rejected', async ({
        request,
    }) => {
        const response = await request.post(`${API_BASE}/users/login`, {
            data: {
                email: TEST_USER.email,
                password: 'WrongPassword1',
            },
        });
        expect(response.status()).toBe(401);
        const body = await response.json();
        expect(body.error).toContain('Invalid credentials');
    });

    test('7 - Get profile (authenticated)', async ({ request }) => {
        const response = await request.get(`${API_BASE}/users/profile`, {
            headers: { Authorization: `Bearer ${jwtToken}` },
        });
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body.email).toBe(TEST_USER.email);
        expect(body.firstName).toBe(TEST_USER.firstName);
        expect(body.lastName).toBe(TEST_USER.lastName);
        expect(body.createdAt).toBeDefined();
    });

    test('8 - Get profile without token is rejected', async ({ request }) => {
        const response = await request.get(`${API_BASE}/users/profile`, {
            headers: { 'Content-Type': 'application/json' },
        });
        expect(response.status()).toBe(401);
    });

    test('9 - Update profile (authenticated)', async ({ request }) => {
        const response = await request.put(`${API_BASE}/users/profile`, {
            headers: { Authorization: `Bearer ${jwtToken}` },
            data: {
                firstName: 'Updated',
                lastName: 'Name',
            },
        });
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body.firstName).toBe('Updated');
        expect(body.lastName).toBe('Name');
    });

    test('10 - Verify profile update persisted', async ({ request }) => {
        const response = await request.get(`${API_BASE}/users/profile`, {
            headers: { Authorization: `Bearer ${jwtToken}` },
        });
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body.firstName).toBe('Updated');
        expect(body.lastName).toBe('Name');
    });

    test('11 - Swagger docs endpoint available', async ({ request }) => {
        const response = await request.get(`${API_BASE}/docs/`, {
            headers: { Accept: 'text/html' },
        });
        expect(response.status()).toBe(200);
    });
});
