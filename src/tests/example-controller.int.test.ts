import request from 'supertest';
import {InversifyExpressServer} from 'inversify-express-utils';
import {diContainer} from '../../inversify.config';  // Your container path
import * as bodyParser from 'body-parser';
import 'reflect-metadata';
import '../controllers'

describe('HelloController (integration)', () => {
    let server: InversifyExpressServer;
    let agent: request.SuperTest<request.Test>;

    beforeAll(() => {
        server = new InversifyExpressServer(diContainer);
        server.setConfig(app => {
            app.use(bodyParser.json());
            app.use(bodyParser.urlencoded({extended: true}));
        });
        const app = server.build();  // ✅ Gets Express app
        agent = request(app);
    });


    it('GET /partner-app/api/hello returns Hello from service', async () => {
        const res = await agent.get('/hello');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({message: 'Hello from injected HelloService'});
    });
});
