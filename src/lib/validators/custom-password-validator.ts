import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from "class-validator";
import { PasswordValidator } from "./password-validator";

/**
 * Custom password validation decorator for class-validator
 * Uses the existing PasswordValidator utility to ensure consistency
 */
export function IsValidPassword(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      name: "isValidPassword",
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, _args: ValidationArguments): boolean {
          if (typeof value !== "string") {
            return false;
          }
          return PasswordValidator.validate(value);
        },
        defaultMessage(_args: ValidationArguments): string {
          return PasswordValidator.getErrorMessage();
        },
      },
    });
  };
}
