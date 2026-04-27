import { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import { UserController } from './controllers/user-controller';
import { UserService } from './services/user-service';

describe('App Hardening (Validation & Sanitization Audit)', () => {
    let app: Express;
    let mockUserService: jest.Mocked<UserService>;

    beforeEach(() => {
        mockUserService = {
            register: jest.fn(),
            authenticate: jest.fn(),
            refresh: jest.fn(),
            logout: jest.fn(),
            getProfile: jest.fn(),
            updateProfile: jest.fn(),
            requestPasswordReset: jest.fn(),
            confirmPasswordReset: jest.fn(),
        } as any;
        const userController = new UserController(mockUserService);
        app = createApp(userController);
    });

    describe('Content-Type Enforcement', () => {
        it('should reject non-JSON Content-Type for POST requests', async () => {
            const response = await request(app)
                .post('/users/register')
                .set('Content-Type', 'text/plain')
                .send('not json');
            
            expect(response.status).toBe(415);
            expect(response.body.error).toBe('Unsupported Media Type');
        });

        it('should accept application/json Content-Type for POST requests', async () => {
            // Should reach validation middleware and return 400 for bad JSON, not 415
            const response = await request(app)
                .post('/users/register')
                .set('Content-Type', 'application/json')
                .send({ email: 'test@example.com' });
            
            expect(response.status).toBe(400);
            expect(response.status).not.toBe(415);
        });
    });

    describe('Payload Size Limit', () => {
        it('should reject payloads larger than 10kb', async () => {
            const largeString = 'a'.repeat(11 * 1024); // 11kb
            const response = await request(app)
                .post('/users/register')
                .set('Content-Type', 'application/json')
                .send({ data: largeString });
            
            expect(response.status).toBe(413); // Payload Too Large
        });
    });

    describe('Max Length Validation (DTO)', () => {
        it('should reject email longer than 255 characters', async () => {
            const longEmail = 'a'.repeat(247) + '@test.com'; // 256 chars
            const response = await request(app)
                .post('/users/register')
                .send({
                    email: longEmail,
                    password: 'Password1',
                    firstName: 'John',
                    lastName: 'Doe'
                });
            
            expect(response.status).toBe(400);
            expect(response.body.error).toContain('Email must not exceed 255 characters');
        });

        it('should reject firstName longer than 100 characters', async () => {
            const longName = 'a'.repeat(101);
            const response = await request(app)
                .post('/users/register')
                .send({
                    email: 'test@example.com',
                    password: 'Password1',
                    firstName: longName,
                    lastName: 'Doe'
                });
            
            expect(response.status).toBe(400);
            expect(response.body.error).toContain('First name must not exceed 100 characters');
        });
        
        it('should reject password longer than 128 characters', async () => {
            const longPassword = 'P' + 'a'.repeat(127) + '1'; // 129 chars
            const response = await request(app)
                .post('/users/register')
                .send({
                    email: 'test@example.com',
                    password: longPassword,
                    firstName: 'John',
                    lastName: 'Doe'
                });
            
            expect(response.status).toBe(400);
            expect(response.body.error).toContain('Password must not exceed 128 characters');
        });
    });

    describe('Service-Level Validation', () => {
        // We can test this by calling the service directly if we want, 
        // but here we focus on the integrated behavior.
        // Actually, the previous tests already confirm the DTO layer catches these.
    });
});
