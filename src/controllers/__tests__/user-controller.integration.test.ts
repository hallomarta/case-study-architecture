import 'reflect-metadata';
import { Container } from 'inversify';
import { InversifyExpressServer } from 'inversify-express-utils';
import request from 'supertest';
import { json } from 'body-parser';
import { Express } from 'express';
import { DataSource } from 'typeorm';
import * as jwt from 'jsonwebtoken';

// Import controller to register decorators
import '../user-controller';

// Import services and repositories
import {
    UserService,
    UserServiceImpl,
    RegisterUserDto,
    PublicUserDto,
    UpdateProfileDto,
} from '../../services/user-service';
import {
    UserRepository,
    UserRepositoryImpl,
} from '../../repositories/user-repository';
import {
    PasswordManagerService,
    PasswordManagerServiceImpl,
} from '../../services/password-manager-service';
import { errorHandler } from '../../lib/middlewares/error-handler';
import {
    getTestDataSource,
    cleanDatabase,
    closeDatabase,
} from '../../__tests__/test-db-setup';

describe('UserController Integration Tests', () => {
    let app: Express.Application;
    let container: Container;
    let dataSource: DataSource;

    const validRegisterData: RegisterUserDto = {
        email: 'testuser@example.com',
        password: 'ValidPass123',
        firstName: 'John',
        lastName: 'Doe',
    };

    beforeAll(async () => {
        // Set up environment variables for tests
        process.env.JWT_SECRET = 'test-secret-key-for-integration-tests';
        process.env.JWT_EXPIRES_IN = '24h';

        // Initialize database connection
        dataSource = await getTestDataSource();

        // Create container
        container = new Container();

        // Bind DataSource
        container
            .bind<DataSource>(Symbol.for('DB'))
            .toConstantValue(dataSource);

        // Bind PasswordManagerService
        container
            .bind<PasswordManagerService>(Symbol.for('PasswordManagerService'))
            .to(PasswordManagerServiceImpl);

        // Bind UserRepository
        container
            .bind<UserRepository>(Symbol.for('UserRepository'))
            .to(UserRepositoryImpl);

        // Bind UserService
        container
            .bind<UserService>(Symbol.for('UserService'))
            .to(UserServiceImpl);

        // Create server
        const server = new InversifyExpressServer(container, null, {
            rootPath: '/partner-app/api',
        });
        server.setConfig(app => {
            app.use(json());
        });

        server.setErrorConfig(app => {
            app.use(errorHandler);
        });

        app = server.build();
    });

    beforeEach(async () => {
        // Clean database before each test
        await cleanDatabase(dataSource);
    });

    afterAll(async () => {
        // Close database connection
        await closeDatabase(dataSource);
    });

    describe('POST /users/register', () => {
        it('should register a new user and return 201 with user data', async () => {
            const response = await request(app)
                .post('/partner-app/api/users/register')
                .send(validRegisterData)
                .expect(201);

            // Verify response structure
            expect(response.body).toHaveProperty('id');
            expect(response.body).toHaveProperty('email', validRegisterData.email);
            expect(response.body).toHaveProperty('firstName', validRegisterData.firstName);
            expect(response.body).toHaveProperty('lastName', validRegisterData.lastName);
            expect(response.body).toHaveProperty('createdAt');
            expect(response.body).toHaveProperty('updatedAt');
            expect(response.body).not.toHaveProperty('password');

            // Verify user exists in database
            const userRepository = container.get<UserRepository>(
                Symbol.for('UserRepository')
            );
            const user = await userRepository.findByEmail(validRegisterData.email);
            expect(user).not.toBeNull();
            expect(user?.email).toBe(validRegisterData.email.toLowerCase());
            expect(user?.firstName).toBe(validRegisterData.firstName);
            expect(user?.lastName).toBe(validRegisterData.lastName);
        });

        describe('validation errors', () => {
            it('should return 400 for invalid email format', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        email: 'invalid-email',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('Invalid email format');
            });

            it('should return 400 for missing email', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        email: '',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('Email is required');
            });

            it('should return 400 for missing password', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        password: '',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('Password is required');
            });

            it('should return 400 for missing firstName', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        firstName: '',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('First name is required');
            });

            it('should return 400 for missing lastName', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        lastName: '',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('Last name is required');
            });

            it('should return 400 for password too short', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        password: 'Short1',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('Password must be at least 8 characters');
            });

            it('should return 400 for password without uppercase', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        password: 'lowercase123',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('uppercase letter');
            });

            it('should return 400 for password without lowercase', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        password: 'UPPERCASE123',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('lowercase letter');
            });

            it('should return 400 for password without number', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        password: 'NoNumberHere',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('number');
            });

            it('should return 400 for empty request body', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({})
                    .expect(400);

                expect(response.body).toHaveProperty('error');
            });
        });

        describe('conflict errors', () => {
            it('should return 409 for duplicate email', async () => {
                // Register first user
                await request(app)
                    .post('/partner-app/api/users/register')
                    .send(validRegisterData)
                    .expect(201);

                // Try to register with same email
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send(validRegisterData)
                    .expect(409);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('already exists');
            });
        });

        describe('data normalization', () => {
            it('should trim and lowercase email during registration', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        email: '  TEST@EXAMPLE.COM  ',
                    })
                    .expect(201);

                expect(response.body.email).toBe('test@example.com');

                // Verify in database
                const userRepository = container.get<UserRepository>(
                    Symbol.for('UserRepository')
                );
                const user = await userRepository.findByEmail('test@example.com');
                expect(user).not.toBeNull();
                expect(user?.email).toBe('test@example.com');
            });

            it('should accept valid email with special characters', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/register')
                    .send({
                        ...validRegisterData,
                        email: 'user+tag@example.co.uk',
                    })
                    .expect(201);

                expect(response.body.email).toBe('user+tag@example.co.uk');
            });
        });
    });

    describe('POST /users/login', () => {
        beforeEach(async () => {
            // Register a user before login tests
            await request(app)
                .post('/partner-app/api/users/register')
                .send(validRegisterData);
        });

        it('should authenticate user and return 200 with JWT token', async () => {
            const loginData = {
                email: validRegisterData.email,
                password: validRegisterData.password,
            };

            const response = await request(app)
                .post('/partner-app/api/users/login')
                .send(loginData)
                .expect(200);

            // Verify response contains token
            expect(response.body).toHaveProperty('token');
            expect(typeof response.body.token).toBe('string');
            expect(response.body.token.length).toBeGreaterThan(0);

            // Verify token is valid JWT
            const decoded = jwt.verify(
                response.body.token,
                process.env.JWT_SECRET!
            ) as { userId: string; email: string };

            expect(decoded).toHaveProperty('userId');
            expect(decoded).toHaveProperty('email', validRegisterData.email.toLowerCase());
        });

        describe('validation errors', () => {
            it('should return 400 for missing email', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/login')
                    .send({
                        password: validRegisterData.password,
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('Email is required');
            });

            it('should return 400 for missing password', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/login')
                    .send({
                        email: validRegisterData.email,
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('Password is required');
            });

            it('should return 400 for invalid email format', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/login')
                    .send({
                        email: 'invalid-email',
                        password: validRegisterData.password,
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
            });
        });

        describe('authentication errors', () => {
            it('should return 401 for non-existent user', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/login')
                    .send({
                        email: 'nonexistent@example.com',
                        password: 'SomePassword123',
                    })
                    .expect(401);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('Invalid credentials');
            });

            it('should return 401 for wrong password', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/login')
                    .send({
                        email: validRegisterData.email,
                        password: 'WrongPassword123',
                    })
                    .expect(401);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('Invalid credentials');
            });
        });

        describe('data normalization', () => {
            it('should trim and lowercase email during login', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/login')
                    .send({
                        email: '  TESTUSER@EXAMPLE.COM  ',
                        password: validRegisterData.password,
                    })
                    .expect(200);

                expect(response.body).toHaveProperty('token');
            });

            it('should handle case-insensitive email matching', async () => {
                const response = await request(app)
                    .post('/partner-app/api/users/login')
                    .send({
                        email: 'TESTUSER@EXAMPLE.COM',
                        password: validRegisterData.password,
                    })
                    .expect(200);

                expect(response.body).toHaveProperty('token');
            });
        });
    });

    describe('GET /users/profile', () => {
        let authToken: string;
        let registeredUser: PublicUserDto;

        beforeEach(async () => {
            // Register and login to get token
            const registerResponse = await request(app)
                .post('/partner-app/api/users/register')
                .send(validRegisterData);

            registeredUser = registerResponse.body;

            const loginResponse = await request(app)
                .post('/partner-app/api/users/login')
                .send({
                    email: validRegisterData.email,
                    password: validRegisterData.password,
                });

            authToken = loginResponse.body.token;
        });

        it('should return 200 with user profile when authenticated', async () => {
            const response = await request(app)
                .get('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            // Verify response structure
            expect(response.body).toHaveProperty('id', registeredUser.id);
            expect(response.body).toHaveProperty('email', registeredUser.email);
            expect(response.body).toHaveProperty('firstName', registeredUser.firstName);
            expect(response.body).toHaveProperty('lastName', registeredUser.lastName);
            expect(response.body).toHaveProperty('createdAt');
            expect(response.body).toHaveProperty('updatedAt');
            expect(response.body).not.toHaveProperty('password');
        });

        describe('authentication errors', () => {
            it('should return 401 when no authorization token is provided', async () => {
                const response = await request(app)
                    .get('/partner-app/api/users/profile')
                    .expect(401);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toHaveProperty('message');
                expect(response.body.error.message).toContain('Authorization token required');
            });

            it('should return 401 when authorization header is missing Bearer prefix', async () => {
                const response = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', 'InvalidToken')
                    .expect(401);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toHaveProperty('message');
            });

            it('should return 401 when token is invalid', async () => {
                const response = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', 'Bearer invalid-token-string')
                    .expect(401);

                expect(response.body).toHaveProperty('error');
            });

            it('should return 401 when token is expired', async () => {
                const expiredToken = jwt.sign(
                    { userId: registeredUser.id, email: registeredUser.email },
                    process.env.JWT_SECRET!,
                    { expiresIn: '-1h' }
                );

                const response = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${expiredToken}`)
                    .expect(401);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toHaveProperty('message');
                expect(response.body.error.message).toContain('expired');
            });

            it('should return 401 when token is signed with wrong secret', async () => {
                const wrongSecretToken = jwt.sign(
                    { userId: registeredUser.id, email: registeredUser.email },
                    'wrong-secret-key'
                );

                const response = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${wrongSecretToken}`)
                    .expect(401);

                expect(response.body).toHaveProperty('error');
            });

            it('should return 401 when token payload is missing userId', async () => {
                const invalidToken = jwt.sign(
                    { email: registeredUser.email },
                    process.env.JWT_SECRET!,
                    { expiresIn: '24h' }
                );

                const response = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${invalidToken}`)
                    .expect(401);

                expect(response.body).toHaveProperty('error');
            });

            it('should return 401 when token payload is missing email', async () => {
                const invalidToken = jwt.sign(
                    { userId: registeredUser.id },
                    process.env.JWT_SECRET!,
                    { expiresIn: '24h' }
                );

                const response = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${invalidToken}`)
                    .expect(401);

                expect(response.body).toHaveProperty('error');
            });

            it('should return 401 for malformed token string', async () => {
                const response = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', 'Bearer not.a.valid.jwt.token')
                    .expect(401);

                expect(response.body).toHaveProperty('error');
            });
        });
    });

    describe('PUT /users/profile', () => {
        let authToken: string;
        let registeredUser: PublicUserDto;

        beforeEach(async () => {
            // Register and login to get token
            const registerResponse = await request(app)
                .post('/partner-app/api/users/register')
                .send(validRegisterData);

            registeredUser = registerResponse.body;

            const loginResponse = await request(app)
                .post('/partner-app/api/users/login')
                .send({
                    email: validRegisterData.email,
                    password: validRegisterData.password,
                });

            authToken = loginResponse.body.token;
        });

        it('should update profile and return 200 with updated data', async () => {
            const updateData: UpdateProfileDto = {
                firstName: 'UpdatedFirstName',
                lastName: 'UpdatedLastName',
            };

            const response = await request(app)
                .put('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .send(updateData)
                .expect(200);

            // Verify response contains updated data
            expect(response.body).toHaveProperty('id', registeredUser.id);
            expect(response.body).toHaveProperty('email', registeredUser.email);
            expect(response.body).toHaveProperty('firstName', updateData.firstName);
            expect(response.body).toHaveProperty('lastName', updateData.lastName);
            expect(response.body).not.toHaveProperty('password');

            // Verify changes are persisted by fetching profile again
            const getProfileResponse = await request(app)
                .get('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(getProfileResponse.body.firstName).toBe(updateData.firstName);
            expect(getProfileResponse.body.lastName).toBe(updateData.lastName);
            expect(getProfileResponse.body.email).toBe(registeredUser.email);
        });

        it('should update only firstName when only firstName is provided', async () => {
            const updateData: UpdateProfileDto = {
                firstName: 'NewFirstName',
            };

            const response = await request(app)
                .put('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .send(updateData)
                .expect(200);

            expect(response.body.firstName).toBe(updateData.firstName);
            expect(response.body.lastName).toBe(registeredUser.lastName);

            // Verify persistence
            const getProfileResponse = await request(app)
                .get('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(getProfileResponse.body.firstName).toBe(updateData.firstName);
            expect(getProfileResponse.body.lastName).toBe(registeredUser.lastName);
        });

        it('should update only lastName when only lastName is provided', async () => {
            const updateData: UpdateProfileDto = {
                lastName: 'NewLastName',
            };

            const response = await request(app)
                .put('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .send(updateData)
                .expect(200);

            expect(response.body.firstName).toBe(registeredUser.firstName);
            expect(response.body.lastName).toBe(updateData.lastName);

            // Verify persistence
            const getProfileResponse = await request(app)
                .get('/partner-app/api/users/profile')
                .set('Authorization', `Bearer ${authToken}`)
                .expect(200);

            expect(getProfileResponse.body.firstName).toBe(registeredUser.firstName);
            expect(getProfileResponse.body.lastName).toBe(updateData.lastName);
        });

        describe('authentication errors', () => {
            it('should return 401 when no authorization token is provided', async () => {
                const response = await request(app)
                    .put('/partner-app/api/users/profile')
                    .send({ firstName: 'Updated' })
                    .expect(401);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toHaveProperty('message');
            });

            it('should return 401 when token is invalid', async () => {
                const response = await request(app)
                    .put('/partner-app/api/users/profile')
                    .set('Authorization', 'Bearer invalid-token')
                    .send({ firstName: 'Updated' })
                    .expect(401);

                expect(response.body).toHaveProperty('error');
            });
        });

        describe('validation errors', () => {
            it('should return 400 for empty update body', async () => {
                const response = await request(app)
                    .put('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${authToken}`)
                    .send({})
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('At least one field');
            });

            it('should return 400 when both firstName and lastName are empty strings', async () => {
                const response = await request(app)
                    .put('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${authToken}`)
                    .send({
                        firstName: '',
                        lastName: '',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('At least one field');
            });

            it('should return 400 when both firstName and lastName are whitespace only', async () => {
                const response = await request(app)
                    .put('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${authToken}`)
                    .send({
                        firstName: '   ',
                        lastName: '   ',
                    })
                    .expect(400);

                expect(response.body).toHaveProperty('error');
                expect(response.body.error).toContain('At least one field');
            });
        });

        describe('data handling', () => {
            it('should handle update with special characters', async () => {
                const updateData: UpdateProfileDto = {
                    firstName: "O'Brien-Smith",
                    lastName: 'José-María',
                };

                const response = await request(app)
                    .put('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${authToken}`)
                    .send(updateData)
                    .expect(200);

                expect(response.body.firstName).toBe(updateData.firstName);
                expect(response.body.lastName).toBe(updateData.lastName);

                // Verify persistence
                const getProfileResponse = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${authToken}`)
                    .expect(200);

                expect(getProfileResponse.body.firstName).toBe(updateData.firstName);
                expect(getProfileResponse.body.lastName).toBe(updateData.lastName);
            });

            it('should handle update with unicode characters', async () => {
                const updateData: UpdateProfileDto = {
                    firstName: '张',
                    lastName: '三',
                };

                const response = await request(app)
                    .put('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${authToken}`)
                    .send(updateData)
                    .expect(200);

                expect(response.body.firstName).toBe(updateData.firstName);
                expect(response.body.lastName).toBe(updateData.lastName);

                // Verify persistence
                const getProfileResponse = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${authToken}`)
                    .expect(200);

                expect(getProfileResponse.body.firstName).toBe(updateData.firstName);
                expect(getProfileResponse.body.lastName).toBe(updateData.lastName);
            });

            it('should trim whitespace from firstName and lastName', async () => {
                const updateData: UpdateProfileDto = {
                    firstName: '  TrimmedFirstName  ',
                    lastName: '  TrimmedLastName  ',
                };

                const response = await request(app)
                    .put('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${authToken}`)
                    .send(updateData)
                    .expect(200);

                expect(response.body.firstName).toBe('TrimmedFirstName');
                expect(response.body.lastName).toBe('TrimmedLastName');

                // Verify persistence
                const getProfileResponse = await request(app)
                    .get('/partner-app/api/users/profile')
                    .set('Authorization', `Bearer ${authToken}`)
                    .expect(200);

                expect(getProfileResponse.body.firstName).toBe('TrimmedFirstName');
                expect(getProfileResponse.body.lastName).toBe('TrimmedLastName');
            });
        });
    });
});
