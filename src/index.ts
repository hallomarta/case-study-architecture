import { json } from 'body-parser';

import 'reflect-metadata';
import dotenv from 'dotenv';
import { InversifyExpressServer } from 'inversify-express-utils';
import swaggerUi from 'swagger-ui-express';

import { getDataSource } from './typeormconfig';

import { diContainer } from '../inversify.config';
import { TYPES } from './lib';
import { swaggerSpec } from './swagger';

dotenv.config();

(async () => {
    try {
        // DB setup
        const dataSource = await getDataSource();
        await dataSource.initialize();
        diContainer.bind(TYPES.DB).toConstantValue(dataSource);

        // Create app server
        const app = new InversifyExpressServer(diContainer, null, {
            rootPath: '/partner-app/api',
        });
        app.setConfig(appInstance => {
            appInstance.use(json());

            appInstance.get('/api-docs.json', (req, res) => {
                res.json(swaggerSpec);
            });
            // TODO: could've resolve type here
            appInstance.use(
                '/api-docs',
                swaggerUi.serve as any,
                swaggerUi.setup(swaggerSpec) as any
            )
        });

        const server = app.build();

        const PORT = process.env.PORT || 9000;

        server.listen(PORT, () => {
            console.log(`Server listening on port ${PORT}`);
        });
    } catch (err) {
        console.error(err);
    }
})();
