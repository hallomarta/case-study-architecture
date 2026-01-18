import { Request, Response, NextFunction } from "express";
import { plainToInstance } from "class-transformer";
import { validate, ValidationError } from "class-validator";
import { ValidationError as DomainValidationError } from "../../common/errors";

/**
 * Creates a validation middleware for request body validation using class-validator
 * @param dtoClass - The DTO class to validate against
 * @returns Express middleware function
 */
export function validateRequest<T extends object>(dtoClass: new () => T) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // Transform plain object to class instance
      const dto = plainToInstance(dtoClass, req.body);

      // Validate the instance
      const errors: ValidationError[] = await validate(dto);

      if (errors.length > 0) {
        // Format validation errors into a readable message
        const errorMessages = errors
          .map((error) => {
            if (error.constraints) {
              return Object.values(error.constraints).join(", ");
            }
            return `${error.property} is invalid`;
          })
          .join("; ");

        return next(new DomainValidationError(errorMessages));
      }

      // Attach validated and transformed DTO to request body
      // Type assertion pattern: `as unknown as Request["body"]` is necessary because:
      // 1. Express Request.body is typed as `any` by default
      // 2. class-transformer's plainToInstance returns the DTO type
      // 3. We need to assert the DTO type is compatible with Request["body"]
      // This is a common pattern in Express middleware when transforming request bodies
      req.body = dto as unknown as Request["body"];

      next();
    } catch (error: unknown) {
      if (error instanceof DomainValidationError) {
        return next(error);
      }
      // If it's a class-validator error or other error, wrap it
      return next(new DomainValidationError("Validation failed"));
    }
  };
}
