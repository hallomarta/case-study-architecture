import { Request, Response, NextFunction } from 'express';
import { validate, ValidationError } from 'class-validator';
import { plainToInstance } from 'class-transformer';

export function validationMiddleware<T extends object>(dtoClass: new () => T) {
    return async (req: Request, res: Response, next: NextFunction) => {
        const dtoInstance = plainToInstance(dtoClass, req.body ?? {});
        const errors = await validate(dtoInstance, {
            whitelist: true,
            forbidNonWhitelisted: false,
            stopAtFirstError: true,
        });

        if (errors.length > 0) {
            const errorMessages = formatErrors(errors);
            res.status(400).json({
                error: errorMessages[0],
                details: errorMessages,
            });
            return;
        }

        req.body = dtoInstance;
        next();
    };
}

function formatErrors(errors: ValidationError[]): string[] {
    const messages: string[] = [];
    for (const error of errors) {
        if (error.constraints) {
            messages.push(...Object.values(error.constraints));
        }
        if (error.children && error.children.length > 0) {
            messages.push(...formatErrors(error.children));
        }
    }
    return messages;
}
