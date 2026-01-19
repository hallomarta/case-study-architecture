import { swaggerBase } from './base';
import { schemas } from './schemas';
import { userPaths } from './paths/users';

export const swaggerSpec = {
    ...swaggerBase,
    components: {
        ...swaggerBase.components,
        schemas,
    },
    paths: {
        ...userPaths,
    },
};
