import { Request, Response, NextFunction } from "express";
import { errorHandler } from "../error-handler";
import {
  ValidationError,
  UnauthorizedError,
  NotFoundError,
  ConflictError,
  TooManyRequestsError,
} from "../../../common/errors";

describe("errorHandler middleware", () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let statusMock: jest.Mock;
  let jsonMock: jest.Mock;

  beforeEach(() => {
    jsonMock = jest.fn().mockReturnThis();
    statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    mockRequest = {};
    mockResponse = {
      status: statusMock,
      json: jsonMock,
      headersSent: false,
    };
    mockNext = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("domain error mapping", () => {
    it("should map ValidationError to 400 with correct response format", () => {
      const error = new ValidationError("Email is required");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Email is required",
          code: "ValidationError",
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should map UnauthorizedError to 401 with correct response format", () => {
      const error = new UnauthorizedError("Invalid credentials");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Invalid credentials",
          code: "UnauthorizedError",
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should map NotFoundError to 404 with correct response format", () => {
      const error = new NotFoundError("User not found");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(404);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "User not found",
          code: "NotFoundError",
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should map ConflictError to 409 with correct response format", () => {
      const error = new ConflictError("Email already exists");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(409);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Email already exists",
          code: "ConflictError",
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should map TooManyRequestsError to 429 with correct response format", () => {
      const error = new TooManyRequestsError(
        "Too many login attempts. Please try again later."
      );

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(429);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Too many login attempts. Please try again later.",
          code: "TooManyRequestsError",
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should map TooManyRequestsError to 429 with retryAfter when provided", () => {
      const error = new TooManyRequestsError(
        "Too many login attempts. Please try again later.",
        3600
      );

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(429);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Too many login attempts. Please try again later.",
          code: "TooManyRequestsError",
          retryAfter: 3600,
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should round up retryAfter to nearest integer", () => {
      const error = new TooManyRequestsError(
        "Too many login attempts. Please try again later.",
        3600.7
      );

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(429);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Too many login attempts. Please try again later.",
          code: "TooManyRequestsError",
          retryAfter: 3601,
        },
      });
    });
  });

  describe("generic error handling", () => {
    it("should map generic Error to 500 with message", () => {
      const error = new Error("Something went wrong");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Something went wrong",
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should map generic Error to 500 with default message when message is empty", () => {
      const error = new Error("");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Internal server error",
        },
      });
    });

    it("should include error code for custom error types", () => {
      class CustomError extends Error {
        constructor(message: string) {
          super(message);
          this.name = "CustomError";
        }
      }
      const error = new CustomError("Custom error message");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Custom error message",
          code: "CustomError",
        },
      });
    });

    it("should not include code for generic Error type", () => {
      const error = new Error("Generic error");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(jsonMock).toHaveBeenCalledWith({
        error: {
          message: "Generic error",
        },
      });
    });
  });

  describe("response already sent", () => {
    it("should call next() if headers already sent", () => {
      mockResponse.headersSent = true;
      const error = new ValidationError("Test error");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).not.toHaveBeenCalled();
      expect(jsonMock).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe("response format consistency", () => {
    it("should always return error object with message property", () => {
      const error = new ValidationError("Test");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      const callArgs = jsonMock.mock.calls[0][0];
      expect(callArgs).toHaveProperty("error");
      expect(callArgs.error).toHaveProperty("message");
      expect(typeof callArgs.error.message).toBe("string");
    });

    it("should include code property when error code is available", () => {
      const error = new ValidationError("Test");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      const callArgs = jsonMock.mock.calls[0][0];
      expect(callArgs.error).toHaveProperty("code");
      expect(callArgs.error.code).toBe("ValidationError");
    });

    it("should not include code property when error code is undefined", () => {
      const error = new Error("Test");

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      const callArgs = jsonMock.mock.calls[0][0];
      expect(callArgs.error).not.toHaveProperty("code");
    });
  });
});
