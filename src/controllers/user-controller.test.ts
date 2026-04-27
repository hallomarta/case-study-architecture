/**
 * Component tests for UserController
 *
 * These tests verify the UserController and its interaction with UserServiceImpl
 * and PasswordManagerServiceImpl.
 *
 * NOTE: The UserRepository is MOCKED here to allow fast, database-independent
 * testing of the controller and service logic. For full end-to-end integration
 * tests including real database behavior, see src/integration.test.ts.
 *
 * Requirements covered: 3.1–3.5, 4.1–4.4, 6.1–6.2, 7.1–7.3
 */

import 'reflect-metadata';
import { Express } from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import { UserController } from './user-controller';
import { UserServiceImpl } from '../services/user-service';
import { PasswordManagerServiceImpl } from '../services/password-manager-service';
import { LogPasswordResetTokenDelivery } from '../services/password-reset-token-delivery';
import { UserRepository } from '../repositories/user-repository';
import { RefreshTokenRepository } from '../repositories/refresh-token-repository';
import { PasswordResetTokenRepository } from '../repositories/password-reset-token-repository';
import { User } from '../entities/user';
import { RefreshToken } from '../entities/refresh-token';
import { PasswordResetToken } from '../entities/password-reset-token';
import { createApp } from '../app';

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

function makeMockRepository(
    overrides: Partial<UserRepository> = {}
): jest.Mocked<UserRepository> {
    return {
        findByEmail: jest.fn().mockResolvedValue(null),
        findById: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(makeUser()),
        update: jest.fn().mockResolvedValue(makeUser()),
        updatePassword: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    } as jest.Mocked<UserRepository>;
}

function makeMockRefreshTokenRepository(
    overrides: Partial<RefreshTokenRepository> = {}
): jest.Mocked<RefreshTokenRepository> {
    return {
        create: jest.fn().mockResolvedValue({ id: 'rt-id' }),
        findByTokenHash: jest.fn().mockResolvedValue(null),
        findActiveByTokenHash: jest.fn().mockResolvedValue(null),
        revoke: jest.fn().mockResolvedValue(undefined),
        revokeByTokenHash: jest.fn().mockResolvedValue(undefined),
        revokeAllForUser: jest.fn().mockResolvedValue(undefined),
        deleteAllExpired: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    } as jest.Mocked<RefreshTokenRepository>;
}

function makeMockPasswordResetTokenRepository(
    overrides: Partial<PasswordResetTokenRepository> = {}
): jest.Mocked<PasswordResetTokenRepository> {
    return {
        create: jest.fn().mockResolvedValue({ id: 'prt-id' }),
        findByTokenHash: jest.fn().mockResolvedValue(null),
        markAsUsed: jest.fn().mockResolvedValue(undefined),
        revokeAllForUser: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    } as jest.Mocked<PasswordResetTokenRepository>;
}

/** Build a signed JWT the same way the service does. */
function buildToken(
    userId: string,
    email: string,
    secret: string = TEST_SECRET
): string {
    return jwt.sign({ userId, email }, secret, {
        expiresIn: '1h',
        algorithm: 'HS256',
        issuer: 'case-study-api',
        audience: 'case-study-users',
    });
}

/** Create a minimal Express app with the UserController mounted. */
function buildApp(
    repo: jest.Mocked<UserRepository>,
    refreshTokenRepo: jest.Mocked<RefreshTokenRepository>,
    passwordResetTokenRepo: jest.Mocked<PasswordResetTokenRepository>
) {
    const passwordManager = new PasswordManagerServiceImpl();
    const delivery = new LogPasswordResetTokenDelivery();
    const userService = new UserServiceImpl(
        repo,
        refreshTokenRepo,
        passwordResetTokenRepo,
        delivery,
        passwordManager
    );
    const controller = new UserController(userService);

    return createApp(controller);
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('UserController integration', () => {
    let repo: jest.Mocked<UserRepository>;
    let refreshTokenRepo: jest.Mocked<RefreshTokenRepository>;
    let passwordResetTokenRepo: jest.Mocked<PasswordResetTokenRepository>;
    let app: Express;
    let originalEnv: NodeJS.ProcessEnv;

    beforeEach(() => {
        repo = makeMockRepository();
        refreshTokenRepo = makeMockRefreshTokenRepository();
        passwordResetTokenRepo = makeMockPasswordResetTokenRepository();
        app = buildApp(repo, refreshTokenRepo, passwordResetTokenRepo);
        originalEnv = { ...process.env };
        process.env.JWT_SECRET = TEST_SECRET;
        process.env.JWT_REFRESH_SECRET = 'refresh-secret';
        process.env.JWT_EXPIRES_IN = TEST_EXPIRES_IN;
        process.env.JWT_REFRESH_EXPIRES_IN = '7d';
    });

    afterEach(() => {
        process.env = originalEnv;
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
        it('returns 400 when email is not a string', async () => {
            const res = await request(app).post('/users/register').send({
                email: 123,
                password: 'Password1',
                firstName: 'Alice',
                lastName: 'Smith',
            });

            expect(res.status).toBe(400);
            expect(res.body).toHaveProperty('details');
        });

        it('returns 400 when password is not a string', async () => {
            const res = await request(app)
                .post('/users/register')
                .send({
                    email: 'alice@example.com',
                    password: { pass: '123' },
                    firstName: 'Alice',
                    lastName: 'Smith',
                });

            expect(res.status).toBe(400);
        });

        it('returns 400 when firstName is not a string', async () => {
            const res = await request(app)
                .post('/users/register')
                .send({
                    email: 'alice@example.com',
                    password: 'Password1',
                    firstName: ['Alice'],
                    lastName: 'Smith',
                });

            expect(res.status).toBe(400);
        });

        it('returns 400 when lastName is not a string', async () => {
            const res = await request(app).post('/users/register').send({
                email: 'alice@example.com',
                password: 'Password1',
                firstName: 'Alice',
                lastName: true,
            });

            expect(res.status).toBe(400);
        });

        it('returns 400 when extra fields are provided (forbidNonWhitelisted)', async () => {
            const res = await request(app).post('/users/register').send({
                email: 'alice@example.com',
                password: 'Password1',
                firstName: 'Alice',
                lastName: 'Smith',
                unknownField: 'value',
            });

            expect(res.status).toBe(400);
            expect(res.body.error).toContain(
                'property unknownField should not exist'
            );
        });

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
        it('returns 200 with accessToken and refreshToken on valid credentials', async () => {
            // We need a real hash that PasswordManagerServiceImpl can verify.
            const passwordManager = new PasswordManagerServiceImpl();
            const realHash = await passwordManager.toHash('Password1');
            repo.findByEmail.mockResolvedValue(
                makeUser({ password: realHash })
            );

            const res = await request(app).post('/users/login').send({
                email: 'alice@example.com',
                password: 'Password1',
            });

            expect(res.status).toBe(200);
            expect(res.body).toHaveProperty('accessToken');
            expect(res.body).toHaveProperty('refreshToken');
            expect(typeof res.body.accessToken).toBe('string');
            expect(typeof res.body.refreshToken).toBe('string');
        });

        // Requirement 4.3 — bad credentials (wrong password)
        it('returns 401 for an incorrect password', async () => {
            const passwordManager = new PasswordManagerServiceImpl();
            const realHash = await passwordManager.toHash('Password1');
            repo.findByEmail.mockResolvedValue(
                makeUser({ password: realHash })
            );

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

        // Edge case — malformed password hash in database
        it('returns 401 when the stored password hash is malformed', async () => {
            repo.findByEmail.mockResolvedValue(
                makeUser({ password: 'malformed.hash.with.too.many.dots' })
            );

            const res = await request(app).post('/users/login').send({
                email: 'alice@example.com',
                password: 'Password1',
            });

            expect(res.status).toBe(401);
            expect(res.body).toHaveProperty('error', 'Invalid credentials');
        });

        it('returns 400 when email is not a string', async () => {
            const res = await request(app).post('/users/login').send({
                email: 123,
                password: 'Password1',
            });

            expect(res.status).toBe(400);
        });

        it('returns 400 when password is not a string', async () => {
            const res = await request(app).post('/users/login').send({
                email: 'alice@example.com',
                password: null,
            });

            expect(res.status).toBe(400);
        });

        it('returns 400 when extra fields are provided', async () => {
            const res = await request(app).post('/users/login').send({
                email: 'alice@example.com',
                password: 'Password1',
                extra: 'field',
            });

            expect(res.status).toBe(400);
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

    // ── POST /users/refresh-token ─────────────────────────────────────────────

    describe('POST /users/refresh-token', () => {
        it('returns 200 with new tokens for valid refresh token', async () => {
            const mockUser = makeUser();
            const refreshToken = jwt.sign(
                { userId: mockUser.id, jti: 'test-jti' },
                'refresh-secret',
                {
                    expiresIn: '7d',
                    algorithm: 'HS256',
                    issuer: 'case-study-api',
                    audience: 'case-study-refresh-tokens',
                }
            );

            refreshTokenRepo.findActiveByTokenHash.mockResolvedValue({
                id: 'rt-id',
                userId: mockUser.id,
                expiresAt: new Date(Date.now() + 100000),
                createdAt: new Date(),
            } as RefreshToken);
            repo.findById.mockResolvedValue(mockUser);

            const res = await request(app).post('/users/refresh-token').send({
                refreshToken,
            });

            expect(res.status).toBe(200);
            expect(res.body).toHaveProperty('accessToken');
            expect(res.body).toHaveProperty('refreshToken');
        });

        it('returns 401 for invalid refresh token', async () => {
            const res = await request(app).post('/users/refresh-token').send({
                refreshToken: 'invalid-token',
            });

            expect(res.status).toBe(401);
        });
    });

    // ── POST /users/logout ─────────────────────────────────────────────────────

    describe('POST /users/logout', () => {
        it('returns 204 on successful logout', async () => {
            const res = await request(app).post('/users/logout').send({
                refreshToken: 'some-token',
            });

            expect(res.status).toBe(204);
            expect(refreshTokenRepo.revokeByTokenHash).toHaveBeenCalled();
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
            const expiredToken = jwt.sign(
                { userId: 'user-uuid-1', email: 'alice@example.com' },
                TEST_SECRET,
                { expiresIn: '-1h' }
            );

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
            repo.update.mockResolvedValue(
                makeUser({ firstName: 'Alicia', lastName: 'Jones' })
            );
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
        it('returns 400 when firstName is not a string', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: 123 });

            expect(res.status).toBe(400);
        });

        it('returns 400 when lastName is not a string', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ lastName: true });

            expect(res.status).toBe(400);
        });

        it('returns 400 when unknown fields are provided', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: 'Alicia', admin: true });

            expect(res.status).toBe(400);
            expect(res.body.error).toContain('property admin should not exist');
        });

        it('returns 400 when neither firstName nor lastName is provided', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({});

            expect(res.status).toBe(400);
            expect(repo.update).not.toHaveBeenCalled();
        });

        // New validation requirements from Task 4

        it('returns 400 when firstName is not a string', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: 123 });

            expect(res.status).toBe(400);
            expect(repo.update).not.toHaveBeenCalled();
        });

        it('returns 400 when lastName is not a string', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ lastName: true });

            expect(res.status).toBe(400);
            expect(repo.update).not.toHaveBeenCalled();
        });

        it('returns 400 when firstName is an empty string', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: '' });

            expect(res.status).toBe(400);
            expect(repo.update).not.toHaveBeenCalled();
        });

        it('returns 400 when firstName is only whitespace', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: '   ' });

            expect(res.status).toBe(400);
            expect(repo.update).not.toHaveBeenCalled();
        });

        it('returns 400 when lastName is an empty string', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ lastName: '' });

            expect(res.status).toBe(400);
            expect(repo.update).not.toHaveBeenCalled();
        });

        it('returns 400 when lastName is only whitespace', async () => {
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ lastName: ' \t\n ' });

            expect(res.status).toBe(400);
            expect(repo.update).not.toHaveBeenCalled();
        });

        it('rejects unknown fields in the update payload', async () => {
            repo.findById.mockResolvedValue(makeUser());
            repo.update.mockResolvedValue(makeUser({ firstName: 'Alicia' }));
            const token = buildToken('user-uuid-1', 'alice@example.com');

            const res = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: 'Alicia', admin: true });

            expect(res.status).toBe(400);
            expect(res.body.error).toContain('property admin should not exist');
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

    // ── POST /users/password-reset/request ────────────────────────────────────

    describe('POST /users/password-reset/request', () => {
        it('returns 202 and generic message for a valid email', async () => {
            repo.findByEmail.mockResolvedValue(makeUser());

            const res = await request(app)
                .post('/users/password-reset/request')
                .send({ email: 'alice@example.com' });

            expect(res.status).toBe(202);
            expect(res.body.message).toMatch(/reset link has been sent/);
        });

        it('returns 202 and generic message even for unknown email', async () => {
            repo.findByEmail.mockResolvedValue(null);

            const res = await request(app)
                .post('/users/password-reset/request')
                .send({ email: 'unknown@example.com' });

            expect(res.status).toBe(202);
            expect(res.body.message).toMatch(/reset link has been sent/);
        });

        it('returns 400 for invalid email payload', async () => {
            const res = await request(app)
                .post('/users/password-reset/request')
                .send({ email: 'not-an-email' });

            expect(res.status).toBe(400);
        });
    });

    // ── POST /users/password-reset/confirm ────────────────────────────────────

    describe('POST /users/password-reset/confirm', () => {
        it('returns 200 on successful password reset', async () => {
            passwordResetTokenRepo.findByTokenHash.mockResolvedValue({
                id: 'token-id',
                userId: 'user-uuid-1',
                expiresAt: new Date(Date.now() + 3600000),
                usedAt: undefined,
            } as PasswordResetToken);

            const res = await request(app)
                .post('/users/password-reset/confirm')
                .send({ token: 'valid-token', newPassword: 'NewPassword1' });

            expect(res.status).toBe(200);
            expect(res.body.message).toMatch(/successfully/);
        });

        it('returns 400 for missing token', async () => {
            const res = await request(app)
                .post('/users/password-reset/confirm')
                .send({ newPassword: 'NewPassword1' });

            expect(res.status).toBe(400);
        });

        it('returns 400 for weak password', async () => {
            const res = await request(app)
                .post('/users/password-reset/confirm')
                .send({ token: 'some-token', newPassword: 'weak' });

            expect(res.status).toBe(400);
        });

        it('returns 400 for invalid or expired token', async () => {
            passwordResetTokenRepo.findByTokenHash.mockResolvedValue(null);

            const res = await request(app)
                .post('/users/password-reset/confirm')
                .send({ token: 'invalid-token', newPassword: 'NewPassword1' });

            expect(res.status).toBe(400);
        });
    });
});
