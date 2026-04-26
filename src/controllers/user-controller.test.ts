/**
 * Integration tests for UserController
 *
 * These tests use Supertest against a real Express app wired with UserController,
 * UserServiceImpl, and PasswordManagerServiceImpl. The UserRepository is mocked
 * so no real database connection is required.
 *
 * Requirements covered: 3.1–3.5, 4.1–4.4, 6.1–6.2, 7.1–7.3
 */

import 'reflect-metadata';
import express, { json } from 'express';
import request from 'supertest';
import { createHmac } from 'crypto';

import { UserController } from './user-controller';
import { UserServiceImpl } from '../services/user-service';
import { PasswordManagerServiceImpl } from '../services/password-manager-service';
import { UserRepository } from '../repositories/user-repository';
import { User } from '../entities/user';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TEST_SECRET = 'integration-test-secret';
const TEST_EXPIRES_IN = '1h';

function makeUser(overrides: Partial<User> = {}): User {
    const user = new User();
    user.id = 'user-uuid-1';
    user.email = 'alice@example.com';
    // A real scrypt hash is expensive; we store a sentinel that the real
    // PasswordManagerService will never match — tests that need a real hash
    // will set it up explicitly.
    user.password = 'placeholder.hash';
    user.firstName = 'Alice';
    user.lastName = 'Smith';
    user.createdAt = new Date('2024-01-01T00:00:00Z');
    user.updatedAt = new Date('2024-01-01T00:00:00Z');
    return Object.assign(user, overrides);
}

function makeMockRepository(overrides: Partial<UserRepository> = {}): jest.Mocked<UserRepository> {
    return {
        findByEmail: jest.fn().mockResolvedValue(null),
        findById: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(makeUser()),
        update: jest.fn().mockResolvedValue(makeUser()),
        ...overrides,
    } as jest.Mocked<UserRepository>;
}

/** Build a signed JWT the same way the service does. */
function base64UrlEncode(input: string): string {
    return Buffer.from(input)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

function buildToken(userId: string, email: string, secret: string = TEST_SECRET): string {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const payload = { userId, email, iat: nowSeconds, exp: nowSeconds + 3600 };
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64UrlEncode(JSON.stringify(payload));
    const signingInput = `${header}.${body}`;
    const signature = createHmac('sha256', secret)
        .update(signingInput)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    return `${signingInput}.${signature}`;
}

/** Create a minimal Express app with the UserController mounted. */
function buildApp(repo: jest.Mocked<UserRepository>) {
    const passwordManager = new PasswordManagerServiceImpl();
    const userService = new UserServiceImpl(repo, passwordManager);
    const controller = new UserController(userService);

    const app = express();
    app.use(json());
    app.use('/users', controller.router);
    return app;
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('UserController integration', () => {
    let repo: jest.Mocked<UserRepository>;
    let app: ReturnType<typeof buildApp>;

    beforeEach(() => {
        repo = makeMockRepository();
        app = buildApp(repo);
        process.env.JWT_SECRET = TEST_SECRET;
        process.env.JWT_EXPIRES_IN = TEST_EXPIRES_IN;
    });

    afterEach(() => {
        delete process.env.JWT_SECRET;
        delete process.env.JWT_EXPIRES_IN;
        jest.clearAllMocks();
    });

    // ── POST /users/register ──────────────────────────────────────────────────

    describe('POST /users/register', () => {
        // Requirement 3.1 — successful registration
        it('returns 201 with user profile (no password) on valid input', async () => {
            repo.findByEmail.mockResolvedValue(null);
            repo.create.mockResolvedValue(makeUser());

            const res = await request(app).post('/users/register').send({
                email: 'alice@example.com',
                password: 'Password1',
                firstName: 'Alice',
                lastName: 'Smith',
            });

            expect(res.status).toBe(201);
            expect(res.body).toMatchObject({
                id: 'user-uuid-1',
                email: 'alice@example.com',
                firstName: 'Alice',
                lastName: 'Smith',
            });
            expect(res.body.password).toBeUndefined();
        });

        // Requirement 3.4 — duplicate email
        it('returns 409 when the email is already registered', async () => {
            repo.findByEmail.mockResolvedValue(makeUser());

            const res = await request(app).post('/users/register').send({
                email: 'alice@example.com',
                password: 'Password1',
                firstName: 'Alice',
                lastName: 'Smith',
            });

            expect(res.status).toBe(409);
            expect(res.body).toHaveProperty('error');
        });

        // Requirement 3.5 — missing required field
        it('returns 400 when firstName is missing', async () => {
            const res = await request(app).post('/users/register').send({
                email: 'alice@example.com',
                password: 'Password1',
                lastName: 'Smith',
            });

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('returns 400 when lastName is missing', async () => {
            const res = await request(app).post('/users/register').send({
                email: 'alice@example.com',
                password: 'Password1',
                firstName: 'Alice',
            });

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        // Requirement 3.2 — invalid email format
        it('returns 400 for an invalid email format', async () => {
            const res = await request(app).post('/users/register').send({
                email: 'not-an-email',
                password: 'Password1',
                firstName: 'Alice',
                lastName: 'Smith',
            });

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        // Requirement 3.3 — weak password
        it('returns 400 when password is too short', async () => {
            const res = await request(app).post('/users/register').send({
                email: 'alice@example.com',
                password: 'Ab1',
                firstName: 'Alice',
                lastName: 'Smith',
            });

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('returns 400 when password has no uppercase letter', async () => {
            const res = await request(app).post('/users/register').send({
                email: 'alice@example.com',
                password: 'password1',
                firstName: 'Alice',
                lastName: 'Smith',
            });

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('returns 400 when password has no digit', async () => {
            const res = await request(app).post('/users/register').send({
                email: 'alice@example.com',
                password: 'PasswordOnly',
                firstName: 'Alice',
                lastName: 'Smith',
            });

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('error');
        });
    });

    // ── POST /users/login ─────────────────────────────────────────────────────

    describe('POST /users/login', () => {
        // Requirement 4.1 — successful login
        it('returns 200 with a JWT token on valid credentials', async () => {
            // We need a real hash that PasswordManagerServiceImpl can verify.
            const passwordManager = new PasswordManagerServiceImpl();
            const realHash = await passwordManager.toHash('Password1');
            repo.findByEmail.mockResolvedValue(makeUser({ password: realHash }));

            const res = await request(app).post('/users/login').send({
                email: 'alice@example.com',
                password: 'Password1',
            });

            expect(res.status).toBe(200);
            expect(res.body).toHaveProperty('token');
            expect(typeof res.body.token).toBe('string');
            expect(res.body.token.split('.')).toHaveLength(3);
        });

        // Requirement 4.3 — bad credentials (wrong password)
        it('returns 401 for an incorrect password', async () => {
            const passwordManager = new PasswordManagerServiceImpl();
            const realHash = await passwordManager.toHash('Password1');
            repo.findByEmail.mockResolvedValue(makeUser({ password: realHash }));

            const res = await request(app).post('/users/login').send({
                email: 'alice@example.com',
                password: 'WrongPassword1',
            });

            expect(res.status).toBe(401);
            expect(res.body).toHaveProperty('error');
        });

        // Requirement 4.3 — bad credentials (unknown email)
        it('returns 401 for an unrecognised email', async () => {
            repo.findByEmail.mockResolvedValue(null);

            const res = await request(app).post('/users/login').send({
                email: 'unknown@example.com',
                password: 'Password1',
            });

            expect(res.status).toBe(401);
            expect(res.body).toHaveProperty('error');
        });

        // Requirement 4.4 — missing fields
        it('returns 400 when email is missing', async () => {
            const res = await request(app).post('/users/login').send({
                password: 'Password1',
            });

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('returns 400 when password is missing', async () => {
            const res = await request(app).post('/users/login').send({
                email: 'alice@example.com',
            });

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('error');
        });
    });

    // ── GET /users/profile ────────────────────────────────────────────────────

    describe('GET /users/profile', () => {
        // Requirement 6.1 — authenticated profile retrieval
        it('returns 200 with user profile for a valid JWT', async () => {
            repo.findById.mockResolvedValue(makeUser());
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res.body).toMatchObject({
                id: 'user-uuid-1',
                email: 'alice@example.com',
                firstName: 'Alice',
                lastName: 'Smith',
            });
            expect(res.body.password).toBeUndefined();
        });

        // Requirement 6.2 — missing JWT
        it('returns 401 when no Authorization header is provided', async () => {
            const res = await request(app).get('/users/profile');

            expect(res.status).toBe(401);
            expect(res.body).toHaveProperty('error');
        });

        // Requirement 5.2 — malformed JWT
        it('returns 401 for a malformed JWT token', async () => {
            const res = await request(app)
                .get('/users/profile')
                .set('Authorization', 'Bearer not.a.valid.token');

            expect(res.status).toBe(401);
            expect(res.body).toHaveProperty('error');
        });

        // Requirement 5.3 — expired JWT
        it('returns 401 with "Token expired" for an expired JWT', async () => {
            const past = Math.floor(Date.now() / 1000) - 3600;
            const payload = {
                userId: 'user-uuid-1',
                email: 'alice@example.com',
                iat: past - 3600,
                exp: past,
            };
            const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
            const body = base64UrlEncode(JSON.stringify(payload));
            const signingInput = `${header}.${body}`;
            const signature = createHmac('sha256', TEST_SECRET)
                .update(signingInput)
                .digest('base64')
                .replace(/\+/g, '-')
                .replace(/\//g, '_')
                .replace(/=+$/, '');
            const expiredToken = `${signingInput}.${signature}`;

            const res = await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${expiredToken}`);

            expect(res.status).toBe(401);
            expect(res.body).toMatchObject({ error: 'Token expired' });
        });
    });

    // ── PUT /users/profile ────────────────────────────────────────────────────

    describe('PUT /users/profile', () => {
        // Requirement 7.1 — successful profile update
        it('returns 200 with updated profile when firstName is provided', async () => {
            repo.findById.mockResolvedValue(makeUser());
            repo.update.mockResolvedValue(makeUser({ firstName: 'Alicia' }));
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: 'Alicia' });

            expect(res.status).toBe(200);
            expect(res.body.firstName).toBe('Alicia');
            expect(res.body.password).toBeUndefined();
        });

        it('returns 200 with updated profile when lastName is provided', async () => {
            repo.findById.mockResolvedValue(makeUser());
            repo.update.mockResolvedValue(makeUser({ lastName: 'Jones' }));
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ lastName: 'Jones' });

            expect(res.status).toBe(200);
            expect(res.body.lastName).toBe('Jones');
        });

        it('returns 200 when both firstName and lastName are provided', async () => {
            repo.findById.mockResolvedValue(makeUser());
            repo.update.mockResolvedValue(makeUser({ firstName: 'Alicia', lastName: 'Jones' }));
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: 'Alicia', lastName: 'Jones' });

            expect(res.status).toBe(200);
            expect(res.body.firstName).toBe('Alicia');
            expect(res.body.lastName).toBe('Jones');
        });

        // Requirement 7.2 — missing update fields
        it('returns 400 when neither firstName nor lastName is provided', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({});

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        // Requirement 7.3 — missing JWT
        it('returns 401 when no Authorization header is provided', async () => {
            const res = await request(app)
                .put('/users/profile')
                .send({ firstName: 'Alicia' });

            expect(res.status).toBe(401);
            expect(res.body).toHaveProperty('error');
        });

        // Requirement 5.2 — invalid JWT on protected route
        it('returns 401 for an invalid JWT token', async () => {
            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', 'Bearer invalid.token.here')
                .send({ firstName: 'Alicia' });

            expect(res.status).toBe(401);
            expect(res.body).toHaveProperty('error');
        });
    });
});
