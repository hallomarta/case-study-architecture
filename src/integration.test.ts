import 'reflect-metadata';
import crypto from 'crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Express } from 'express';
import jwt from 'jsonwebtoken';

import { Container } from 'inversify';

import { createApp } from './app';
import { User } from './entities/user';
import { RefreshToken } from './entities/refresh-token';
import { PasswordResetToken } from './entities/password-reset-token';
import {
    UserRepository,
    UserRepositoryImpl,
} from './repositories/user-repository';
import {
    RefreshTokenRepository,
    RefreshTokenRepositoryImpl,
} from './repositories/refresh-token-repository';
import {
    PasswordResetTokenRepository,
    PasswordResetTokenRepositoryImpl,
} from './repositories/password-reset-token-repository';
import { UserServiceImpl, UserService } from './services/user-service';
import {
    PasswordManagerServiceImpl,
    PasswordManagerService,
} from './services/password-manager-service';
import {
    PasswordResetTokenDelivery,
    LogPasswordResetTokenDelivery,
} from './services/password-reset-token-delivery';
import { UserController } from './controllers/user-controller';
import { JwtPayload } from './middleware/auth-middleware';
import { TYPES } from './lib';

/**
 * Reusable test helper for building the app with a test DI container.
 */
function createTestApp(dataSource: DataSource): {
    app: Express;
    container: Container;
    userService: UserService;
    userController: UserController;
} {
    const container = new Container();

    // Bind dependencies in singleton scope so we can resolve the same instances for spying in tests
    container.bind<DataSource>(TYPES.DB).toConstantValue(dataSource);
    container
        .bind<UserRepository>(TYPES.UserRepository)
        .to(UserRepositoryImpl)
        .inSingletonScope();
    container
        .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
        .to(RefreshTokenRepositoryImpl)
        .inSingletonScope();
    container
        .bind<PasswordResetTokenRepository>(TYPES.PasswordResetTokenRepository)
        .to(PasswordResetTokenRepositoryImpl)
        .inSingletonScope();
    container
        .bind<PasswordManagerService>(TYPES.PasswordManagerService)
        .to(PasswordManagerServiceImpl)
        .inSingletonScope();
    container
        .bind<PasswordResetTokenDelivery>(TYPES.PasswordResetTokenDelivery)
        .to(LogPasswordResetTokenDelivery)
        .inSingletonScope();
    container
        .bind<UserService>(TYPES.UserService)
        .to(UserServiceImpl)
        .inSingletonScope();

    // Resolve dependencies
    const userService = container.get<UserService>(TYPES.UserService);
    const userController = new UserController(userService);
    const app = createApp(userController);

    return { app, container, userService, userController };
}

describe('Integration Tests (README endpoints)', () => {
    let dataSource: DataSource;
    let app: Express;
    let userRepository: UserRepositoryImpl;

    const JWT_SECRET = 'integration-test-secret';

    let originalEnv: NodeJS.ProcessEnv;

    // ─── Helpers ──────────────────────────────────────────────────────────────

    const registerUser = (data: Record<string, unknown>) =>
        request(app).post('/users/register').send(data);
    const loginUser = (data: Record<string, unknown>) =>
        request(app).post('/users/login').send(data);

    beforeAll(async () => {
        originalEnv = { ...process.env };
        process.env.JWT_SECRET = JWT_SECRET;
        process.env.JWT_REFRESH_SECRET = 'refresh-secret';
        process.env.JWT_EXPIRES_IN = '1h';
        process.env.JWT_REFRESH_EXPIRES_IN = '7d';

        dataSource = new DataSource({
            type: 'sqlite',
            database: ':memory:',
            entities: [User, RefreshToken, PasswordResetToken],
            synchronize: true,
        });
        await dataSource.initialize();

        const testApp = createTestApp(dataSource);
        app = testApp.app;

        // Also need the repository for some low-level checks or spying in tests
        userRepository = testApp.container.get<UserRepository>(
            TYPES.UserRepository
        ) as UserRepositoryImpl;
    });

    afterAll(async () => {
        await dataSource.destroy();
        process.env = originalEnv;
    });

    beforeEach(async () => {
        await dataSource.getRepository(RefreshToken).delete({});
        await dataSource.getRepository(User).delete({});
    });

    describe('POST /users/register', () => {
        const validRegistration = {
            email: 'test@example.com',
            password: 'Password1',
            firstName: 'John',
            lastName: 'Doe',
        };

        it('should register a user successfully and hash the password', async () => {
            const response = await registerUser(validRegistration).expect(201);

            // Verify supported path assertion
            expect(response.status).toBe(201);

            expect(response.body).toMatchObject({
                email: 'test@example.com',
                firstName: 'John',
                lastName: 'Doe',
            });
            expect(response.body.id).toBeDefined();
            expect(response.body.password).toBeUndefined();

            // Verify hashing
            const user = await dataSource
                .getRepository(User)
                .findOneBy({ email: 'test@example.com' });
            expect(user).not.toBeNull();
            expect(user?.password).not.toBe('Password1');
            expect(user?.password).toContain('.'); // Our password manager uses salt.hash format
        });

        it('should return 409 for duplicate registration', async () => {
            await registerUser(validRegistration).expect(201);

            const response = await registerUser(validRegistration).expect(409);

            expect(response.body.error).toBe('Email already in use');
        });

        it('should return 409 for duplicate registration (case-insensitive email)', async () => {
            await registerUser(validRegistration).expect(201);

            const response = await registerUser({
                ...validRegistration,
                email: 'TEST@EXAMPLE.COM',
            }).expect(409);

            expect(response.body.error).toBe('Email already in use');
        });

        it('should return 409 when a race condition occurs (database-level duplicate handling)', async () => {
            await registerUser(validRegistration).expect(201);

            // Force findByEmail to return null even though the user exists,
            // simulating a race condition where the pre-check passes.
            const findByEmailSpy = jest
                .spyOn(userRepository, 'findByEmail')
                .mockResolvedValueOnce(null);

            const response = await registerUser(validRegistration).expect(409);

            expect(response.body.error).toBe('Email already in use');
            expect(findByEmailSpy).toHaveBeenCalled();

            findByEmailSpy.mockRestore();
        });

        it('should not support the legacy /partner-app/api prefix', async () => {
            await request(app)
                .post('/partner-app/api/users/register')
                .send(validRegistration)
                .expect(404);
        });

        it('should return 400 for validation failures', async () => {
            const invalidRegistrations = [
                {
                    data: { ...validRegistration, email: 'not-an-email' },
                    error: 'A valid email address is required',
                },
                {
                    data: { ...validRegistration, password: 'short' },
                    error: 'Password must contain at least one numeric digit',
                },
                {
                    data: { ...validRegistration, firstName: '' },
                    error: 'firstName is required',
                },
                {
                    data: { ...validRegistration, lastName: '' },
                    error: 'lastName is required',
                },
                {
                    data: { ...validRegistration, firstName: '   ' },
                    error: 'firstName is required',
                },
                {
                    data: { ...validRegistration, lastName: ' \t ' },
                    error: 'lastName is required',
                },
            ];

            for (const { data, error } of invalidRegistrations) {
                const response = await request(app)
                    .post('/users/register')
                    .send(data)
                    .expect(400);
                expect(response.body.error).toBe(error);
            }
        });
    });

    describe('POST /users/login', () => {
        const validRegistration = {
            email: 'login@example.com',
            password: 'Password1',
            firstName: 'John',
            lastName: 'Doe',
        };

        beforeEach(async () => {
            await registerUser(validRegistration).expect(201);
        });

        it('should login successfully and return tokens', async () => {
            const response = await loginUser({
                email: 'login@example.com',
                password: 'Password1',
            }).expect(200);

            expect(response.body.accessToken).toBeDefined();
            expect(response.body.refreshToken).toBeDefined();
            const decoded = jwt.verify(
                response.body.accessToken,
                JWT_SECRET
            ) as JwtPayload;
            expect(decoded.email).toBe('login@example.com');
            expect(decoded.userId).toBeDefined();
        });

        it('should login successfully with padded/differently cased email', async () => {
            const response = await loginUser({
                email: '  LOGIN@example.com  ',
                password: 'Password1',
            }).expect(200);

            expect(response.body.accessToken).toBeDefined();
        });

        it('should return 401 for unknown email', async () => {
            const response = await loginUser({
                email: 'unknown@example.com',
                password: 'Password1',
            }).expect(401);

            expect(response.body.error).toBe('Invalid credentials');
        });

        it('should return 401 for wrong password', async () => {
            const response = await loginUser({
                email: 'login@example.com',
                password: 'WrongPassword1',
            }).expect(401);

            expect(response.body.error).toBe('Invalid credentials');
        });

        it('should return 401 for a user with a corrupt stored password hash', async () => {
            await dataSource.getRepository(User).save({
                email: 'corrupt@example.com',
                password: 'not-a-valid-hash',
                firstName: 'Corrupt',
                lastName: 'User',
            });

            const response = await loginUser({
                email: 'corrupt@example.com',
                password: 'Password1',
            }).expect(401);

            expect(response.body.error).toBe('Invalid credentials');
        });
    });

    describe('POST /users/refresh-token', () => {
        let refreshToken: string;

        beforeEach(async () => {
            await registerUser({
                email: 'refresh@example.com',
                password: 'Password1',
                firstName: 'John',
                lastName: 'Doe',
            }).expect(201);

            const loginResponse = await loginUser({
                email: 'refresh@example.com',
                password: 'Password1',
            }).expect(200);

            refreshToken = loginResponse.body.refreshToken;
        });

        it('should return new tokens for a valid refresh token', async () => {
            const response = await request(app)
                .post('/users/refresh-token')
                .send({ refreshToken })
                .expect(200);

            expect(response.body.accessToken).toBeDefined();
            expect(response.body.refreshToken).toBeDefined();
        });

        it('should return 401 for a revoked refresh token', async () => {
            // Logout to revoke token
            await request(app)
                .post('/users/logout')
                .send({ refreshToken })
                .expect(204);

            // Try to refresh
            await request(app)
                .post('/users/refresh-token')
                .send({ refreshToken })
                .expect(401);
        });

        it('should return 401 for a signed but invalid-shape refresh token', async () => {
            const invalidShapeToken = jwt.sign(
                { notUserId: 'some-id' },
                'refresh-secret'
            );
            await request(app)
                .post('/users/refresh-token')
                .send({ refreshToken: invalidShapeToken })
                .expect(401)
                .then(response => {
                    expect(response.body.error).toBe('Invalid refresh token');
                });
        });

        it('should return 401 for a validly signed refresh token that is not in persistence', async () => {
            const notInPersistenceToken = jwt.sign(
                { userId: 'some-user-id', jti: 'some-jti' },
                'refresh-secret'
            );
            await request(app)
                .post('/users/refresh-token')
                .send({ refreshToken: notInPersistenceToken })
                .expect(401)
                .then(response => {
                    expect(response.body.error).toBe('Invalid refresh token');
                });
        });

        it('should return 401 if decoded userId does not match stored userId', async () => {
            // Create two users
            const user1 = await dataSource.getRepository(User).save({
                email: 'user1@example.com',
                password: 'password',
                firstName: 'User',
                lastName: 'One',
            });
            const user2 = await dataSource.getRepository(User).save({
                email: 'user2@example.com',
                password: 'password',
                firstName: 'User',
                lastName: 'Two',
            });

            const token = jwt.sign(
                { userId: user1.id, jti: 'some-jti' },
                'refresh-secret'
            );
            const tokenHash = crypto
                .createHash('sha256')
                .update(token)
                .digest('hex');

            // Store token for user1 but associate it with user2 in DB
            await dataSource.getRepository(RefreshToken).save({
                userId: user2.id,
                tokenHash: tokenHash,
                expiresAt: new Date(Date.now() + 10000),
            });

            await request(app)
                .post('/users/refresh-token')
                .send({ refreshToken: token })
                .expect(401)
                .then(response => {
                    expect(response.body.error).toBe('Invalid refresh token');
                });
        });

        it('should create two distinct refresh token hashes for two immediate logins', async () => {
            const registration = {
                email: 'immediate@example.com',
                password: 'Password1',
                firstName: 'John',
                lastName: 'Doe',
            };
            await registerUser(registration).expect(201);

            const login1 = await loginUser({
                email: 'immediate@example.com',
                password: 'Password1',
            }).expect(200);

            const login2 = await loginUser({
                email: 'immediate@example.com',
                password: 'Password1',
            }).expect(200);

            expect(login1.body.refreshToken).not.toBe(login2.body.refreshToken);

            const hash1 = crypto
                .createHash('sha256')
                .update(login1.body.refreshToken)
                .digest('hex');
            const hash2 = crypto
                .createHash('sha256')
                .update(login2.body.refreshToken)
                .digest('hex');

            expect(hash1).not.toBe(hash2);

            const storedTokens = await dataSource
                .getRepository(RefreshToken)
                .find({
                    where: {
                        userId:
                            login1.body.user?.id ||
                            (
                                await dataSource.getRepository(User).findOneBy({
                                    email: 'immediate@example.com',
                                })
                            )?.id,
                    },
                });

            const hashes = storedTokens.map(t => t.tokenHash);
            expect(hashes).toContain(hash1);
            expect(hashes).toContain(hash2);
        });

        it('should return 401 for a refresh token signed without jti', async () => {
            const tokenWithoutJti = jwt.sign(
                { userId: 'some-id' },
                'refresh-secret'
            );
            await request(app)
                .post('/users/refresh-token')
                .send({ refreshToken: tokenWithoutJti })
                .expect(401)
                .then(response => {
                    expect(response.body.error).toBe('Invalid refresh token');
                });
        });

        it('should return 401 for a refresh token signed with empty or non-string jti', async () => {
            const tokenWithEmptyJti = jwt.sign(
                { userId: 'some-id', jti: '' },
                'refresh-secret'
            );
            await request(app)
                .post('/users/refresh-token')
                .send({ refreshToken: tokenWithEmptyJti })
                .expect(401);

            const tokenWithNumberJti = jwt.sign(
                { userId: 'some-id', jti: 123 },
                'refresh-secret'
            );
            await request(app)
                .post('/users/refresh-token')
                .send({ refreshToken: tokenWithNumberJti })
                .expect(401);
        });

        it('should revoke exactly the supplied refresh token and not affect other tokens for the same user', async () => {
            const registration = {
                email: 'revoke@example.com',
                password: 'Password1',
                firstName: 'John',
                lastName: 'Doe',
            };
            await registerUser(registration).expect(201);

            const login1 = await loginUser({
                email: 'revoke@example.com',
                password: 'Password1',
            }).expect(200);

            const login2 = await loginUser({
                email: 'revoke@example.com',
                password: 'Password1',
            }).expect(200);

            const token1 = login1.body.refreshToken;
            const token2 = login2.body.refreshToken;

            const hash1 = crypto
                .createHash('sha256')
                .update(token1)
                .digest('hex');
            const hash2 = crypto
                .createHash('sha256')
                .update(token2)
                .digest('hex');

            // Logout with token1
            await request(app)
                .post('/users/logout')
                .send({ refreshToken: token1 })
                .expect(204);

            // Token1 should be revoked
            const stored1 = await dataSource
                .getRepository(RefreshToken)
                .findOneBy({ tokenHash: hash1 });
            expect(stored1?.revokedAt).not.toBeNull();

            // Token2 should NOT be revoked
            const stored2 = await dataSource
                .getRepository(RefreshToken)
                .findOneBy({ tokenHash: hash2 });
            expect(stored2?.revokedAt).toBeNull();
        });
    });

    describe('GET /users/profile', () => {
        let token: string;
        let userId: string;

        beforeEach(async () => {
            const regResponse = await registerUser({
                email: 'profile@example.com',
                password: 'Password1',
                firstName: 'Jane',
                lastName: 'Doe',
            }).expect(201);

            userId = regResponse.body.id;

            const loginResponse = await loginUser({
                email: 'profile@example.com',
                password: 'Password1',
            }).expect(200);

            token = loginResponse.body.accessToken;
        });

        it('should return the persisted profile for authenticated user', async () => {
            const response = await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .expect(200);

            expect(response.body).toMatchObject({
                id: userId,
                email: 'profile@example.com',
                firstName: 'Jane',
                lastName: 'Doe',
            });
        });

        it('should return 401 for missing token', async () => {
            await request(app).get('/users/profile').expect(401);
        });

        it('should return 401 for malformed token', async () => {
            await request(app)
                .get('/users/profile')
                .set('Authorization', 'Bearer not-a-token')
                .expect(401);
        });

        it('should return 401 for wrong secret', async () => {
            const wrongToken = jwt.sign(
                { userId, email: 'profile@example.com' },
                'wrong-secret'
            );
            await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${wrongToken}`)
                .expect(401);
        });

        it('should return 401 for expired token', async () => {
            const expiredToken = jwt.sign(
                { userId, email: 'profile@example.com' },
                JWT_SECRET,
                { expiresIn: '-1s' }
            );

            const response = await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${expiredToken}`)
                .expect(401);

            expect(response.body.error).toBe('Token expired');
        });

        it('should return 401 for signed but invalid-shape token (missing email)', async () => {
            const token = jwt.sign({ userId }, JWT_SECRET);

            const response = await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .expect(401);

            expect(response.body.error).toBe('Unauthorized');
        });

        it('should return 401 for signed but invalid-shape token (missing userId)', async () => {
            const token = jwt.sign(
                { email: 'profile@example.com' },
                JWT_SECRET
            );

            const response = await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .expect(401);

            expect(response.body.error).toBe('Unauthorized');
        });

        it('should return 401 for signed string payload', async () => {
            const token = jwt.sign('just-a-string', JWT_SECRET);

            const response = await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .expect(401);

            expect(response.body.error).toBe('Unauthorized');
        });
    });

    describe('PUT /users/profile', () => {
        let token: string;

        beforeEach(async () => {
            await registerUser({
                email: 'update@example.com',
                password: 'Password1',
                firstName: 'Original',
                lastName: 'Name',
            }).expect(201);

            const loginResponse = await loginUser({
                email: 'update@example.com',
                password: 'Password1',
            }).expect(200);

            token = loginResponse.body.accessToken;
        });

        it('should update profile and return updated values', async () => {
            const response = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: 'Updated' })
                .expect(200);

            expect(response.body.firstName).toBe('Updated');
            expect(response.body.lastName).toBe('Name');

            // Verify persistence
            const getResponse = await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .expect(200);
            expect(getResponse.body.firstName).toBe('Updated');
        });

        it('should update both fields', async () => {
            const response = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({ firstName: 'NewFirst', lastName: 'NewLast' })
                .expect(200);

            expect(response.body.firstName).toBe('NewFirst');
            expect(response.body.lastName).toBe('NewLast');
        });

        it('should return 400 for invalid update payloads', async () => {
            const invalidUpdates = [
                {
                    data: { firstName: '' },
                    error: 'firstName must be a non-empty string',
                },
                {
                    data: { lastName: '   ' },
                    error: 'lastName must be a non-empty string',
                },
                {
                    data: {},
                    error: 'At least one of firstName or lastName must be provided',
                },
                {
                    data: { firstName: 123 },
                    error: 'firstName must be a non-empty string',
                },
            ];

            for (const { data, error } of invalidUpdates) {
                const response = await request(app)
                    .put('/users/profile')
                    .set('Authorization', `Bearer ${token}`)
                    .send(data)
                    .expect(400);
                expect(response.body.error).toBe(error);
            }
        });
    });

    describe('DI Regression Tests', () => {
        it('should fail to resolve UserService if UserRepository is not bound', () => {
            const incompleteContainer = new Container();
            // We only bind DB and UserService implementation, but UserService depends on UserRepository
            incompleteContainer
                .bind<DataSource>(TYPES.DB)
                .toConstantValue(dataSource);
            incompleteContainer
                .bind<UserService>(TYPES.UserService)
                .to(UserServiceImpl);
            incompleteContainer
                .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
                .to(RefreshTokenRepositoryImpl);
            incompleteContainer
                .bind<PasswordManagerService>(TYPES.PasswordManagerService)
                .to(PasswordManagerServiceImpl);

            expect(() => incompleteContainer.get(TYPES.UserService)).toThrow();
        });

        it('should fail to resolve UserService if RefreshTokenRepository is not bound', () => {
            const incompleteContainer = new Container();
            incompleteContainer
                .bind<DataSource>(TYPES.DB)
                .toConstantValue(dataSource);
            incompleteContainer
                .bind<UserService>(TYPES.UserService)
                .to(UserServiceImpl);
            incompleteContainer
                .bind<UserRepository>(TYPES.UserRepository)
                .to(UserRepositoryImpl);
            incompleteContainer
                .bind<PasswordManagerService>(TYPES.PasswordManagerService)
                .to(PasswordManagerServiceImpl);

            expect(() => incompleteContainer.get(TYPES.UserService)).toThrow();
        });

        it('should fail to resolve UserRepository if DB is not bound', () => {
            const incompleteContainer = new Container();
            incompleteContainer
                .bind<UserRepository>(TYPES.UserRepository)
                .to(UserRepositoryImpl);

            expect(() =>
                incompleteContainer.get(TYPES.UserRepository)
            ).toThrow();
        });
    });
});
