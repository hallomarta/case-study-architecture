import 'reflect-metadata';
import { Express } from 'express';
import request from 'supertest';
import { UserController } from './user-controller';
import { UserServiceImpl } from '../services/user-service';
import { PasswordManagerServiceImpl } from '../services/password-manager-service';
import { LogPasswordResetTokenDelivery } from '../services/password-reset-token-delivery';
import { createApp } from '../app';
import { PasswordManagerService } from '../services/password-manager-service';
import { UserRepository } from '../repositories/user-repository';
import { RefreshTokenRepository } from '../repositories/refresh-token-repository';
import { PasswordResetTokenRepository } from '../repositories/password-reset-token-repository';
import { User } from '../entities/user';

describe('Login Rate Limiting', () => {
    let app: Express;
    let repo: jest.Mocked<UserRepository>;
    let refreshTokenRepo: jest.Mocked<RefreshTokenRepository>;
    let passwordResetTokenRepo: jest.Mocked<PasswordResetTokenRepository>;
    let passwordManager: PasswordManagerService;

    beforeEach(() => {
        // Set environment variables for JWT
        process.env.JWT_SECRET = 'test-secret';
        process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

        // Mock repositories
        repo = {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updatePassword: jest.fn(),
        } as unknown as jest.Mocked<UserRepository>;
        refreshTokenRepo = {
            create: jest.fn(),
            findByTokenHash: jest.fn(),
            revoke: jest.fn(),
            revokeAllForUser: jest.fn(),
        } as unknown as jest.Mocked<RefreshTokenRepository>;
        passwordResetTokenRepo = {
            create: jest.fn(),
            findByTokenHash: jest.fn(),
            markAsUsed: jest.fn(),
        } as unknown as jest.Mocked<PasswordResetTokenRepository>;
        passwordManager = new PasswordManagerServiceImpl();
        const delivery = new LogPasswordResetTokenDelivery();
        const userService = new UserServiceImpl(
            repo,
            refreshTokenRepo,
            passwordResetTokenRepo,
            delivery,
            passwordManager
        );
        const controller = new UserController(userService);

        // We use the app created with the controller which uses the loginRateLimiter middleware.
        // Note: Since LOGIN_RATE_LIMIT_MAX_ATTEMPTS might be set in the environment,
        // we'll just make enough requests to exceed it if we need to.
        // For these tests to be reliable, we use unique emails.
        app = createApp(controller);
    });

    it('allows login attempts within the limit', async () => {
        const email = `within-limit-${Date.now()}@example.com`;
        repo.findByEmail.mockResolvedValue(null); // Force 401

        const res = await request(app).post('/users/login').send({
            email,
            password: 'Password1',
        });
        expect(res.status).toBe(401);
    });

    it('throttles login attempts exceeding the limit', async () => {
        const email = `throttle-${Date.now()}@example.com`;
        repo.findByEmail.mockResolvedValue(null); // Force 401

        // Get the limit from env or default to 10
        const limit = parseInt(
            process.env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS || '10',
            10
        );

        // Make 'limit' failed attempts
        for (let i = 0; i < limit; i++) {
            const res = await request(app).post('/users/login').send({
                email,
                password: 'WrongPassword',
            });
            expect(res.status).toBe(401);
        }

        // The next attempt should be throttled
        const res = await request(app).post('/users/login').send({
            email,
            password: 'WrongPassword',
        });

        expect(res.status).toBe(429);
        expect(res.body.error).toBe(
            'Too many login attempts, please try again later.'
        );
    });

    it('does not throttle successful login attempts', async () => {
        const email = `success-${Date.now()}@example.com`;
        const password = 'Password1';
        const hash = await passwordManager.toHash(password);
        repo.findByEmail.mockResolvedValue({
            id: '1',
            email,
            password: hash,
        } as User);

        const limit = parseInt(
            process.env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS || '10',
            10
        );

        // Make more than 'limit' successful attempts
        for (let i = 0; i < limit + 1; i++) {
            const res = await request(app).post('/users/login').send({
                email,
                password,
            });
            expect(res.status).toBe(200);
        }
    });

    it('keys by both IP and email (separate counts for different emails)', async () => {
        const email1 = `user1-${Date.now()}@example.com`;
        const email2 = `user2-${Date.now()}@example.com`;
        repo.findByEmail.mockResolvedValue(null);

        const limit = parseInt(
            process.env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS || '10',
            10
        );

        // Exhaust limit for email1
        for (let i = 0; i < limit; i++) {
            await request(app)
                .post('/users/login')
                .send({ email: email1, password: 'P' });
        }

        // Next for email1 is throttled
        let res = await request(app)
            .post('/users/login')
            .send({ email: email1, password: 'P' });
        expect(res.status).toBe(429);

        // First for email2 (same IP) is NOT throttled
        res = await request(app)
            .post('/users/login')
            .send({ email: email2, password: 'P' });
        expect(res.status).toBe(401);
    });

    it('does not apply rate limiting to registration', async () => {
        const email = `reg-${Date.now()}@example.com`;
        repo.findByEmail.mockResolvedValue(null);
        repo.create.mockResolvedValue({ id: '1', email } as User);

        const limit = parseInt(
            process.env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS || '10',
            10
        );

        // Even if we have many "login-like" registrations (not really a thing, but let's say we call it many times)
        // It shouldn't be affected by the login rate limiter.
        for (let i = 0; i < limit + 1; i++) {
            const res = await request(app)
                .post('/users/register')
                .send({
                    email: `new-${i}-${email}`,
                    password: 'Password1',
                    firstName: 'A',
                    lastName: 'B',
                });
            expect(res.status).toBe(201);
        }
    });
});
