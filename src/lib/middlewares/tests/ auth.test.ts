import { requireAuth, AuthRequest } from "../auth";
import { UnauthorizedError } from "../../errors/unauthorized-error";
import jwt from "jsonwebtoken";
import { Response, NextFunction } from "express";

jest.mock("jsonwebtoken");

describe("requireAuth middleware", () => {
  let req: Partial<AuthRequest>;
  let res: Partial<Response>;
  let next: jest.MockedFunction<NextFunction>;

  beforeEach(() => {
    req = {
      headers: {},
    };
    res = {};
    next = jest.fn();
  });

  it("throws UnauthorizedError if there is no Authorization header", () => {
    expect(() =>
      requireAuth(req as AuthRequest, res as Response, next)
    ).toThrow(UnauthorizedError);

    expect(next).not.toHaveBeenCalled();
  });

  it("throws UnauthorizedError if the token is invalid", () => {
    req.headers = {
      authorization: "Bearer invalid-token",
    };

    (jwt.verify as jest.Mock).mockImplementation(() => {
      throw new Error("invalid token");
    });

    expect(() =>
      requireAuth(req as AuthRequest, res as Response, next)
    ).toThrow(UnauthorizedError);

    expect(next).not.toHaveBeenCalled();
  });

  it("sets userId and calls next if token is valid", () => {
    req.headers = {
      authorization: "Bearer valid-token",
    };

    (jwt.verify as jest.Mock).mockReturnValue({
      userId: "user-123",
    });

    requireAuth(req as AuthRequest, res as Response, next);

    expect(req.userId).toBe("user-123");
    expect(next).toHaveBeenCalledTimes(1);
  });
});
