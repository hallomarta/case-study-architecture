import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from "class-validator";
import { EmailValidator } from "./email-validator";

/**
 * Custom email validation decorator for class-validator
 * Uses the existing EmailValidator utility to ensure consistency
 */
export function IsValidEmail(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      name: "isValidEmail",
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, _args: ValidationArguments): boolean {
          if (typeof value !== "string") {
            return false;
          }
          return EmailValidator.validate(value);
        },
        defaultMessage(_args: ValidationArguments): string {
          return "Invalid email format";
        },
      },
    });
  };
}
