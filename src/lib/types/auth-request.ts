import { Request } from "express";

export interface UserPayload {
  userId: string;
  email: string;
}

export interface AuthRequest extends Request {
  user: UserPayload;
}
