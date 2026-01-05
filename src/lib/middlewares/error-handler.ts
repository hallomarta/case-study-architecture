import type { Request, Response, NextFunction } from "express";

import { BaseError } from "../errors/base-error";
import { InternalServerError } from "../errors/internal-server-error";

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof BaseError && !(err instanceof InternalServerError)) {
    res.status(err.statusCode).json({ error: err.message });
  } else {
    if (process.env.NODE_ENV !== "test") {
      console.error({
        message: err.message,
        stack: err.stack,
        requestUrl: req.originalUrl,
        requestMethod: req.method,
      });
    }

    res.status(500).json({ error: "Internal Server Error" });
  }
}
