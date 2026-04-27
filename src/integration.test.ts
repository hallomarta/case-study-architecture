import 'reflect-metadata';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Express } from 'express';
import jwt from 'jsonwebtoken';

import { Container } from 'inversify';

import { createApp } from './app';
import { User } from './entities/user';
import { UserRepository, UserRepositoryImpl } from './repositories/user-repository';
import { UserServiceImpl, UserService } from './services/user-service';
import { PasswordManagerServiceImpl, PasswordManagerService } from './services/password-manager-service';
import { UserController } from './controllers/user-controller';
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
    container.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl).inSingletonScope();
    container.bind<PasswordManagerService>(TYPES.PasswordManagerService).to(PasswordManagerServiceImpl).inSingletonScope();
    container.bind<UserService>(TYPES.UserService).to(UserServiceImpl).inSingletonScope();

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

    beforeAll(async () => {
        process.env.JWT_SECRET = JWT_SECRET;
        process.env.JWT_EXPIRES_IN = '1h';

        dataSource = new DataSource({
            type: 'sqlite',
            database: ':memory:',
            entities: [User],
            synchronize: true,
        });
        await dataSource.initialize();

        const testApp = createTestApp(dataSource);
        app = testApp.app;

        // Also need the repository for some low-level checks or spying in tests
        userRepository = testApp.container.get<UserRepository>(TYPES.UserRepository) as UserRepositoryImpl;
    });

    afterAll(async () => {
        await dataSource.destroy();
        delete process.env.JWT_SECRET;
        delete process.env.JWT_EXPIRES_IN;
    });

    beforeEach(async () => {
        const repository = dataSource.getRepository(User);
        await repository.delete({});
    });

    describe('POST /users/register', () => {
        const validRegistration = {
            email: 'test@example.com',
            password: 'Password1',
            firstName: 'John',
            lastName: 'Doe',
        };

        it('should register a user successfully and hash the password', async () => {
            const response = await request(app)
                .post('/users/register')
                .send(validRegistration)
                .expect(201);

            expect(response.body).toMatchObject({
                email: 'test@example.com',
                firstName: 'John',
                lastName: 'Doe',
            });
            expect(response.body.id).toBeDefined();
            expect(response.body.password).toBeUndefined();

            // Verify hashing
            const user = await dataSource.getRepository(User).findOneBy({ email: 'test@example.com' });
            expect(user).toBeDefined();
            expect(user!.password).not.toBe('Password1');
            expect(user!.password).toContain('.'); // Our password manager uses salt.hash format
        });

        it('should return 409 for duplicate registration', async () => {
            await request(app).post('/users/register').send(validRegistration).expect(201);

            const response = await request(app)
                .post('/users/register')
                .send(validRegistration)
                .expect(409);

            expect(response.body.error).toBe('Email already in use');
        });

        it('should return 409 for duplicate registration (case-insensitive email)', async () => {
            await request(app).post('/users/register').send(validRegistration).expect(201);

            const response = await request(app)
                .post('/users/register')
                .send({ ...validRegistration, email: 'TEST@EXAMPLE.COM' })
                .expect(409);

            expect(response.body.error).toBe('Email already in use');
        });

        it('should return 409 when a race condition occurs (database-level duplicate handling)', async () => {
            await request(app).post('/users/register').send(validRegistration).expect(201);

            // Force findByEmail to return null even though the user exists,
            // simulating a race condition where the pre-check passes.
            const findByEmailSpy = jest.spyOn(userRepository, 'findByEmail').mockResolvedValueOnce(null);

            const response = await request(app)
                .post('/users/register')
                .send(validRegistration)
                .expect(409);

            expect(response.body.error).toBe('Email already in use');
            expect(findByEmailSpy).toHaveBeenCalled();

            findByEmailSpy.mockRestore();
        });

        it('should return 400 for validation failures', async () => {
            const invalidRegistrations = [
                { data: { ...validRegistration, email: 'not-an-email' }, error: 'A valid email address is required' },
                { data: { ...validRegistration, password: 'short' }, error: 'Password must be at least 8 characters long' },
                { data: { ...validRegistration, firstName: '' }, error: 'firstName is required' },
                { data: { ...validRegistration, lastName: '' }, error: 'lastName is required' },
                { data: { ...validRegistration, firstName: '   ' }, error: 'firstName is required' },
                { data: { ...validRegistration, lastName: ' \t ' }, error: 'lastName is required' },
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
            await request(app).post('/users/register').send(validRegistration).expect(201);
        });

        it('should login successfully and return a JWT', async () => {
            const response = await request(app)
                .post('/users/login')
                .send({
                    email: 'login@example.com',
                    password: 'Password1',
                })
                .expect(200);

            expect(response.body.token).toBeDefined();
            const decoded = jwt.verify(response.body.token, JWT_SECRET) as any;
            expect(decoded.email).toBe('login@example.com');
            expect(decoded.userId).toBeDefined();
        });

        it('should login successfully with padded/differently cased email', async () => {
            const response = await request(app)
                .post('/users/login')
                .send({
                    email: '  LOGIN@example.com  ',
                    password: 'Password1',
                })
                .expect(200);

            expect(response.body.token).toBeDefined();
        });

        it('should return 401 for unknown email', async () => {
            const response = await request(app)
                .post('/users/login')
                .send({
                    email: 'unknown@example.com',
                    password: 'Password1',
                })
                .expect(401);

            expect(response.body.error).toBe('Invalid credentials');
        });

        it('should return 401 for wrong password', async () => {
            const response = await request(app)
                .post('/users/login')
                .send({
                    email: 'login@example.com',
                    password: 'WrongPassword1',
                })
                .expect(401);

            expect(response.body.error).toBe('Invalid credentials');
        });
    });

    describe('GET /users/profile', () => {
        let token: string;
        let userId: string;

        beforeEach(async () => {
            const regResponse = await request(app)
                .post('/users/register')
                .send({
                    email: 'profile@example.com',
                    password: 'Password1',
                    firstName: 'Jane',
                    lastName: 'Doe',
                })
                .expect(201);
            
            userId = regResponse.body.id;

            const loginResponse = await request(app)
                .post('/users/login')
                .send({
                    email: 'profile@example.com',
                    password: 'Password1',
                })
                .expect(200);
            
            token = loginResponse.body.token;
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
            const wrongToken = jwt.sign({ userId, email: 'profile@example.com' }, 'wrong-secret');
            await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${wrongToken}`)
                .expect(401);
        });

        it('should return 401 for expired token', async () => {
            const expiredToken = jwt.sign(
                { userId, email: 'profile@example.com' },
                JWT_SECRET,
                { expiresIn: '0s' }
            );
            // Wait a bit to ensure it's expired
            await new Promise(resolve => setTimeout(resolve, 100));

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
            const token = jwt.sign({ email: 'profile@example.com' }, JWT_SECRET);
            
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
            await request(app)
                .post('/users/register')
                .send({
                    email: 'update@example.com',
                    password: 'Password1',
                    firstName: 'Original',
                    lastName: 'Name',
                })
                .expect(201);

            const loginResponse = await request(app)
                .post('/users/login')
                .send({
                    email: 'update@example.com',
                    password: 'Password1',
                })
                .expect(200);
            
            token = loginResponse.body.token;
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
                { data: { firstName: '' }, error: 'firstName must be a non-empty string' },
                { data: { lastName: '   ' }, error: 'lastName must be a non-empty string' },
                { data: {}, error: 'At least one of firstName or lastName must be provided' },
                { data: { firstName: 123 }, error: 'firstName must be a non-empty string' },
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
            incompleteContainer.bind<DataSource>(TYPES.DB).toConstantValue(dataSource);
            incompleteContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);
            
            expect(() => incompleteContainer.get(TYPES.UserService)).toThrow();
        });

        it('should fail to resolve UserRepository if DB is not bound', () => {
            const incompleteContainer = new Container();
            incompleteContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
            
            expect(() => incompleteContainer.get(TYPES.UserRepository)).toThrow();
        });
    });
});
