import { Request, Response, NextFunction } from "express";
import { validateRequest } from "../validate-request";
import { ValidationError } from "../../../common/errors";
import { RegisterUserDto } from "../../../dto/user";

describe("validateRequest middleware", () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockRequest = {
      body: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  it("should call next() when validation passes", async () => {
    mockRequest.body = {
      email: "test@example.com",
      password: "ValidPass123",
      firstName: "John",
      lastName: "Doe",
    };

    const middleware = validateRequest(RegisterUserDto);
    await middleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalled();
    expect(mockNext).toHaveBeenCalledWith();
  });

  it("should call next with ValidationError when email is invalid", async () => {
    mockRequest.body = {
      email: "invalid-email",
      password: "ValidPass123",
      firstName: "John",
      lastName: "Doe",
    };

    const middleware = validateRequest(RegisterUserDto);
    await middleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalledWith(expect.any(ValidationError));
  });

  it("should call next with ValidationError when password is invalid", async () => {
    mockRequest.body = {
      email: "test@example.com",
      password: "short",
      firstName: "John",
      lastName: "Doe",
    };

    const middleware = validateRequest(RegisterUserDto);
    await middleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalledWith(expect.any(ValidationError));
  });

  it("should call next with ValidationError when required fields are missing", async () => {
    mockRequest.body = {
      email: "test@example.com",
      // missing password, firstName, lastName
    };

    const middleware = validateRequest(RegisterUserDto);
    await middleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalledWith(expect.any(ValidationError));
  });

  it("should call next with ValidationError when fields are empty strings", async () => {
    mockRequest.body = {
      email: "",
      password: "",
      firstName: "",
      lastName: "",
    };

    const middleware = validateRequest(RegisterUserDto);
    await middleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalledWith(expect.any(ValidationError));
  });

  it("should transform and attach validated DTO to request body", async () => {
    mockRequest.body = {
      email: "test@example.com",
      password: "ValidPass123",
      firstName: "John",
      lastName: "Doe",
    };

    const middleware = validateRequest(RegisterUserDto);
    await middleware(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockRequest.body).toBeInstanceOf(RegisterUserDto);
    expect((mockRequest.body as RegisterUserDto).email).toBe(
      "test@example.com"
    );
  });

  describe("error handling edge cases", () => {
    it("should handle validation errors without constraints", async () => {
      // Use a DTO that might produce errors without constraints
      // We'll test with invalid data that class-validator might handle differently
      mockRequest.body = {
        email: null, // Invalid type
        password: null,
        firstName: null,
        lastName: null,
      };

      const middleware = validateRequest(RegisterUserDto);
      await middleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // Should call next with ValidationError
      expect(mockNext).toHaveBeenCalledWith(expect.any(ValidationError));
    });

    it("should handle errors during validation process", async () => {
      // Test with circular reference or other problematic data
      const circularData: any = { email: "test@example.com" };
      circularData.self = circularData; // Create circular reference

      mockRequest.body = circularData;

      const middleware = validateRequest(RegisterUserDto);
      await middleware(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // Should handle gracefully
      expect(mockNext).toHaveBeenCalled();
    });
  });
});
