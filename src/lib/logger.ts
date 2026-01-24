import pino from 'pino';
import { env, isProduction, isTest } from '../config';

export const logger = pino({
    level: isTest ? 'silent' : env.LOG_LEVEL,
    transport: isProduction
        ? undefined
        : {
              target: 'pino-pretty',
              options: {
                  colorize: true,
                  translateTime: 'SYS:standard',
                  ignore: 'pid,hostname',
              },
          },
});

export default logger;
