import {
  controller,
  httpPost,
  httpGet,
  httpPut,
  request,
  response,
  requestBody,
} from "inversify-express-utils";
import { inject } from "inversify";
import { Response } from "express";
import { UserService } from "../services/user-service";
import { AuthRequest } from "../lib/types/auth-request";
import { authMiddleware } from "../middleware/auth-middleware";
import { LoginRequest, RegisterRequest } from "lib/dtos/auth-dtos";
import { UpdateProfileDto } from "lib/dtos/user.dto";

@controller("/users")
export class UserController {
  constructor(@inject("UserService") private userService: UserService) {}

  @httpPost("/register")
  async register(
    @requestBody() body: RegisterRequest,
    @response() res: Response
  ) {
    try {
      const user = await this.userService.register(body);
      return res.status(201).json(user);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";

      return res.status(400).json({ error: message });
    }
  }

  @httpPost("/login")
  async login(@requestBody() body: LoginRequest, @response() res: Response) {
    try {
      const result = await this.userService.authenticate(
        body.email,
        body.password
      );
      return res.status(200).json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Invalid credentials";
      return res.status(401).json({ error: message });
    }
  }

  @httpGet("/profile", authMiddleware)
  async getProfile(@request() req: AuthRequest, @response() res: Response) {
    const user = await this.userService.getProfile(req.user.userId);
    return res.status(200).json(user);
  }

  @httpPut("/profile", authMiddleware)
  async updateProfile(
    @request() req: AuthRequest,
    @requestBody() body: UpdateProfileDto,
    @response() res: Response
  ) {
    try {
      await this.userService.updateProfile(req.user.userId, body);
      return res.status(204).send();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";

      return res.status(400).json({ error: message });
    }
  }
}
