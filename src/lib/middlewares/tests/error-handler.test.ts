import { Request, Response, NextFunction } from "express";

import { errorHandler } from "../error-handler"; // Assuming errorHandler.ts is in the same directory
import { InternalServerError } from "../../errors/internal-server-error";
import { BadRequestError } from "../../errors/bad-request-error";

describe("errorHandler Middleware", () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;
  let consoleSpy: jest.SpyInstance;

  process.env.NODE_ENV = "development"; // Set to development to enable console logging

  beforeEach(() => {
    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });
    mockRequest = {
      originalUrl: "/test",
      method: "GET",
    };
    mockResponse = {
      status: mockStatus,
    };
    mockNext = jest.fn();
    consoleSpy = jest.spyOn(console, "error").mockImplementation(); // Suppress console.error output during tests
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  test.each([
    [new BadRequestError(), 400, "Bad Request", false],
    [new InternalServerError(), 500, "Internal Server Error", true],
    [new Error("Generic Test Error"), 500, "Internal Server Error", true],
  ])(
    "should handle %p correctly",
    (error, expectedStatus, expectedMessage, shouldLog) => {
      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockStatus).toHaveBeenCalledWith(expectedStatus);
      expect(mockJson).toHaveBeenCalledWith({ error: expectedMessage });

      if (shouldLog) {
        expect(consoleSpy).toHaveBeenCalledWith({
          message: error.message,
          stack: error.stack,
          requestUrl: mockRequest.originalUrl,
          requestMethod: mockRequest.method,
        });
      } else {
        expect(consoleSpy).not.toHaveBeenCalled();
      }
    }
  );
});
