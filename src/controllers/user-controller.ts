import { Request, Response } from "express";
import { inject } from "inversify";
import {
  controller,
  httpPost,
  httpGet,
  httpPut,
  request,
  response,
} from "inversify-express-utils";
import {
  TYPES,
  AuthenticatedRequest,
  RegisterUserDto,
  LoginUserDto,
  UpdateProfileDto,
  RefreshTokenDto,
  RequestPasswordResetDto,
  ResetPasswordDto,
} from "../lib";
import { UserService } from "../services";
import {
  AuthMiddleware,
  validationMiddleware,
  loginRateLimiter,
  registerRateLimiter,
} from "../middleware";

@controller("/users")
export class UserController {
  constructor(@inject(TYPES.UserService) private userService: UserService) {}

  @httpPost(
    "/register",
    registerRateLimiter,
    validationMiddleware(RegisterUserDto),
  )
  async register(@request() req: Request, @response() res: Response) {
    const result = await this.userService.register(req.body);
    return res.status(201).json({
      status: "success",
      data: result,
    });
  }

  @httpPost("/login", loginRateLimiter, validationMiddleware(LoginUserDto))
  async login(@request() req: Request, @response() res: Response) {
    const { email, password } = req.body;
    const result = await this.userService.authenticate(email, password);
    return res.status(200).json({
      status: "success",
      data: result,
    });
  }

  @httpPost("/refresh", validationMiddleware(RefreshTokenDto))
  async refresh(@request() req: Request, @response() res: Response) {
    const { refreshToken } = req.body;
    const result = await this.userService.refreshToken(refreshToken);
    return res.status(200).json({
      status: "success",
      data: result,
    });
  }

  @httpPost("/logout", validationMiddleware(RefreshTokenDto))
  async logout(@request() req: Request, @response() res: Response) {
    const { refreshToken } = req.body;
    await this.userService.logout(refreshToken);
    return res.status(200).json({
      status: "success",
      message: "Logged out successfully",
    });
  }

  @httpGet("/profile", AuthMiddleware)
  async getProfile(
    @request() req: AuthenticatedRequest,
    @response() res: Response,
  ) {
    const userId = req.user!.userId;
    const result = await this.userService.getProfile(userId);
    return res.status(200).json({
      status: "success",
      data: result,
    });
  }

  @httpPut("/profile", AuthMiddleware, validationMiddleware(UpdateProfileDto))
  async updateProfile(
    @request() req: AuthenticatedRequest,
    @response() res: Response,
  ) {
    const userId = req.user!.userId;
    const result = await this.userService.updateProfile(userId, req.body);
    return res.status(200).json({
      status: "success",
      data: result,
    });
  }

  @httpPost(
    "/password/reset-request",
    validationMiddleware(RequestPasswordResetDto),
  )
  async requestPasswordReset(
    @request() req: Request,
    @response() res: Response,
  ) {
    const { email } = req.body;
    await this.userService.requestPasswordReset(email);
    return res.status(200).json({
      status: "success",
      message: "If the email exists, a password reset link has been sent",
    });
  }

  @httpPost("/password/reset", validationMiddleware(ResetPasswordDto))
  async resetPassword(@request() req: Request, @response() res: Response) {
    const { token, newPassword } = req.body;
    await this.userService.resetPassword(token, newPassword);
    return res.status(200).json({
      status: "success",
      message: "Password has been reset successfully",
    });
  }
}
