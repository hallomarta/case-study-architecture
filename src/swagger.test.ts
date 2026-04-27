import { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import { UserController } from './controllers/user-controller';
import { UserService } from './services/user-service';

describe('Swagger Documentation', () => {
    let app: Express;
    let mockUserService: UserService;

    beforeEach(() => {
        mockUserService = {} as UserService;
        const userController = new UserController(mockUserService);
        app = createApp(userController);
    });

    it('should serve Swagger UI at /docs/', async () => {
        const response = await request(app).get('/docs/');
        expect(response.status).toBe(200);
        expect(response.text).toContain('<title>Swagger UI</title>');
    });

    it('should redirect /docs to /docs/', async () => {
        const response = await request(app).get('/docs');
        expect(response.status).toBe(301);
    });

    it('should serve raw OpenAPI JSON at /openapi.json', async () => {
        const response = await request(app).get('/openapi.json');
        expect(response.status).toBe(200);
        expect(response.body.openapi).toBe('3.0.0');
        expect(response.body.info.title).toBe('Case Study API');
    });
});
