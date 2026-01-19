import { Request, Response, NextFunction } from "express";
import {
  validate,
  ValidationError as ClassValidatorError,
} from "class-validator";
import { plainToClass } from "class-transformer";
import { ValidationError } from "../lib";

export function validationMiddleware<T extends object>(type: new () => T) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const dto = plainToClass(type, req.body);
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      if (errors.length > 0) {
        const formattedErrors = errors.map((error: ClassValidatorError) => ({
          property: error.property,
          constraints: error.constraints,
          value: error.value,
        }));

        throw new ValidationError("Validation failed", formattedErrors);
      }

      req.body = dto;
      next();
    } catch (error) {
      next(error);
    }
  };
}
