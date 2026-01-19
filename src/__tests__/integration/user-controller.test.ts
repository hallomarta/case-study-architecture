import 'reflect-metadata';
import request from 'supertest';
import { Container } from 'inversify';
import { InversifyExpressServer } from 'inversify-express-utils';
import { json } from 'body-parser';
import { DataSource } from 'typeorm';
import { createTestDatabase, closeTestDatabase, clearDatabase } from '../test-utils';
import { TYPES } from '../../lib';

import {
    PasswordManagerService,
    PasswordManagerServiceImpl,
    UserService,
    UserServiceImpl,
    JwtService,
    JwtServiceImpl,
} from '../../services';

import {
    UserRepository,
    UserRepositoryImpl,
    TokenRepository,
    TokenRepositoryImpl
} from '../../repositories';

import { AuthMiddleware } from '../../middleware/auth';
import '../../controllers';

describe('User API Integration Tests', () => {
    let app: any;
    let dataSource: DataSource;
    let container: Container;

    beforeAll(async () => {
        dataSource = await createTestDatabase();

        container = new Container();

        container.bind(TYPES.DB).toConstantValue(dataSource);

        container.bind<PasswordManagerService>(TYPES.PasswordManagerService).to(PasswordManagerServiceImpl);
        container.bind<UserService>(TYPES.UserService).to(UserServiceImpl);
        container.bind<JwtService>(TYPES.JwtService).to(JwtServiceImpl);
        container.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
        container.bind<TokenRepository>(TYPES.TokenRepository).to(TokenRepositoryImpl);
        container.bind<AuthMiddleware>(TYPES.AuthMiddleware).to(AuthMiddleware);


        const server = new InversifyExpressServer(container, null, {
            rootPath: '/partner-app/api',
        });

        server.setConfig((app) => {
            app.use(json());
        });

        app = server.build();
    });

    afterAll(async () => {
        await closeTestDatabase(dataSource);
    });

    beforeEach(async () => {
        await clearDatabase(dataSource);
    });

    describe('POST /users/register', () => {
        const validUser = {
            email: 'test@example.com',
            password: 'Test123!',
            firstName: 'John',
            lastName: 'Doe',
        };

        it('should register a new user successfully', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/register')
                .send(validUser)
                .expect(201);

            expect(response.body).toHaveProperty('id');
            expect(response.body.email).toBe(validUser.email);
            expect(response.body.firstName).toBe(validUser.firstName);
            expect(response.body.lastName).toBe(validUser.lastName);
            expect(response.body).not.toHaveProperty('password'); // Password should not be returned
        });

        it('should return 409 when email already exists', async () => {
            await request(app)
                .post('/partner-app/api/users/register')
                .send(validUser)
                .expect(201);

            const response = await request(app)
                .post('/partner-app/api/users/register')
                .send(validUser)
                .expect(409);

            expect(response.body).toHaveProperty('error');
            expect(response.body.error).toContain('already exists');
        });

        it('should return 400 for invalid email', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/register')
                .send({
                    ...validUser,
                    email: 'invalid-email',
                })
                .expect(400);

            expect(response.body).toHaveProperty('errors');
            expect(response.body.errors).toContain('Invalid email format');
        });

        it('should return 400 for short password', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/register')
                .send({
                    ...validUser,
                    password: 'short',
                })
                .expect(400);

            expect(response.body).toHaveProperty('errors');
            expect(response.body.errors[0]).toContain('at least 8 characters');
        });

        it('should return 400 for password without uppercase', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/register')
                .send({
                    ...validUser,
                    password: 'test123!',
                })
                .expect(400);

            expect(response.body).toHaveProperty('errors');
        });

        it('should return 400 for missing fields', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/register')
                .send({
                    email: 'test@example.com',
                })
                .expect(400);

            expect(response.body).toHaveProperty('errors');
        });
    });

    describe('POST /users/login', () => {
        const userCredentials = {
            email: 'test@example.com',
            password: 'Test123!',
        };

        beforeEach(async () => {
            await request(app)
                .post('/partner-app/api/users/register')
                .send({
                    ...userCredentials,
                    firstName: 'John',
                    lastName: 'Doe',
                });
        });

        it('should login successfully with correct credentials', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/login')
                .send(userCredentials)
                .expect(200);

            expect(response.body).toHaveProperty('accessToken');
            expect(response.body).toHaveProperty('refreshToken');
            expect(response.body).toHaveProperty('expiresAt');
            expect(response.body).toHaveProperty('user');
            expect(response.body.user.email).toBe(userCredentials.email);
            expect(response.body.user).not.toHaveProperty('password');

            const now = Math.floor(Date.now() / 1000);
            expect(response.body.expiresAt).toBeGreaterThan(now);
            expect(response.body.expiresAt).toBeLessThan(now + 1000); 
        });

        it('should return 401 for wrong password', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/login')
                .send({
                    email: userCredentials.email,
                    password: 'WrongPassword123!',
                })
                .expect(401);

            expect(response.body).toHaveProperty('error');
            expect(response.body.error).toContain('Invalid email or password');
        });

        it('should return 401 for non-existent user', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/login')
                .send({
                    email: 'nonexistent@example.com',
                    password: 'Test123!',
                })
                .expect(401);

            expect(response.body).toHaveProperty('error');
            expect(response.body.error).toContain('Invalid email or password');
        });

        it('should return 400 for missing email', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/login')
                .send({
                    password: 'Test123!',
                })
                .expect(400);

            expect(response.body).toHaveProperty('errors');
        });
    });

    describe('POST /users/refresh', () => {
        let refreshToken: string;

        beforeEach(async () => {
            await request(app)
                .post('/partner-app/api/users/register')
                .send({
                    email: 'test@example.com',
                    password: 'Test123!',
                    firstName: 'John',
                    lastName: 'Doe',
                });

            const loginResponse = await request(app)
                .post('/partner-app/api/users/login')
                .send({
                    email: 'test@example.com',
                    password: 'Test123!',
                });

            refreshToken = loginResponse.body.refreshToken;
        });

        it('should refresh access token with valid refresh token', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/refresh')
                .send({ refreshToken })
                .expect(200);

            expect(response.body).toHaveProperty('accessToken');
            expect(response.body).toHaveProperty('expiresAt');
            
            // Verify expiresAt is a future Unix timestamp
            const now = Math.floor(Date.now() / 1000);
            expect(response.body.expiresAt).toBeGreaterThan(now);
            expect(response.body.expiresAt).toBeLessThan(now + 1000); // Within reasonable range
        });

        it('should return 401 with invalid refresh token', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/refresh')
                .send({ refreshToken: 'invalid-token' })
                .expect(401);

            expect(response.body).toHaveProperty('error');
        });

        it('should return 401 with revoked refresh token', async () => {
            // Logout to revoke the token
            await request(app)
                .post('/partner-app/api/users/logout')
                .send({ refreshToken })
                .expect(200);

            // Try to use revoked token
            const response = await request(app)
                .post('/partner-app/api/users/refresh')
                .send({ refreshToken })
                .expect(401);

            expect(response.body).toHaveProperty('error');
            expect(response.body.error).toContain('not found or revoked');
        });

        it('should return 400 when refresh token is missing', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/refresh')
                .send({})
                .expect(400);

            expect(response.body).toHaveProperty('errors');
            expect(response.body.errors).toContain('Refresh token is required');
        });
    });

    describe('GET /users/profile', () => {
        let authToken: string;

        beforeEach(async () => {
            await request(app)
                .post('/partner-app/api/users/register')
                .send({
                    email: 'test@example.com',
                    password: 'Test123!',
                    firstName: 'John',
                    lastName: 'Doe',
                });

            const loginResponse = await request(app)
                .post('/partner-app/api/users/login')
                .send({
                    email: 'test@example.com',
                    password: 'Test123!',
                });

            authToken = loginResponse.body.accessToken;
        });

        it('should get user profile with valid token', async () => {
            const response = await request(app)
                .get('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(response.body).toHaveProperty('id');
            expect(response.body.email).toBe('test@example.com');
            expect(response.body.firstName).toBe('John');
            expect(response.body.lastName).toBe('Doe');
            expect(response.body).not.toHaveProperty('password');
        });

        it('should return 401 without token', async () => {
            const response = await request(app)
                .get('/partner-app/api/users/profile')
                .expect(401);

            expect(response.body).toHaveProperty('error');
            expect(response.body.error).toContain('Authorization header missing');
        });

        it('should return 401 with invalid token', async () => {
            const response = await request(app)
                .get('/partner-app/api/users/profile')
                .set('Authorization', 'Bearer invalid-token')
                .expect(401);

            expect(response.body).toHaveProperty('error');
        });

        it('should return 401 with malformed authorization header', async () => {
            const response = await request(app)
                .get('/partner-app/api/users/profile')
                .set('Authorization', 'InvalidFormat token')
                .expect(401);

            expect(response.body).toHaveProperty('error');
        });
    });

    describe('PUT /users/profile', () => {
        let authToken: string;

        beforeEach(async () => {
            await request(app)
                .post('/partner-app/api/users/register')
                .send({
                    email: 'test@example.com',
                    password: 'Test123!',
                    firstName: 'John',
                    lastName: 'Doe',
                });

            const loginResponse = await request(app)
                .post('/partner-app/api/users/login')
                .send({
                    email: 'test@example.com',
                    password: 'Test123!',
                });

            authToken = loginResponse.body.accessToken;
        });

        it('should update user profile with valid token', async () => {
            const response = await request(app)
                .put('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                    firstName: 'Jane',
                    lastName: 'Smith',
                })
                .expect(200);

            expect(response.body.firstName).toBe('Jane');
            expect(response.body.lastName).toBe('Smith');
            expect(response.body.email).toBe('test@example.com'); // Email shouldn't change
        });

        it('should update only firstName', async () => {
            const response = await request(app)
                .put('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                    firstName: 'Jane',
                })
                .expect(200);

            expect(response.body.firstName).toBe('Jane');
            expect(response.body.lastName).toBe('Doe');
        });

        it('should return 401 without token', async () => {
            const response = await request(app)
                .put('/partner-app/api/users/profile')
                .send({
                    firstName: 'Jane',
                })
                .expect(401);

            expect(response.body).toHaveProperty('error');
        });

        it('should return 400 for invalid firstName', async () => {
            const response = await request(app)
                .put('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                    firstName: 'J',
                })
                .expect(400);

            expect(response.body).toHaveProperty('errors');
        });
    });
});
