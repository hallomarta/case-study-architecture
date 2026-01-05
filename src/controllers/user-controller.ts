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

import { UserService } from "../services/user-service";
import { requireAuth, AuthRequest } from "../lib/middlewares/auth";
import { TYPES, RegisterUserDto, LoginUserDto, UpdateUserDto } from "../lib";

@controller("/users")
export class UserController {
  constructor(@inject(TYPES.UserService) private userService: UserService) {}

  @httpPost("/register")
  async register(@requestBody() data: RegisterUserDto, @response() res) {
    const user = await this.userService.register(data);
    res.status(201).send(user);
  }

  @httpPost("/login")
  async login(@requestBody() data: LoginUserDto, @response() res) {
    const token = await this.userService.authenticate(
      data.email,
      data.password
    );
    res.send(token);
  }

  @httpGet("/profile", requireAuth)
  async profile(@request() req: AuthRequest, @response() res) {
    const user = await this.userService.getProfile(req.userId!);
    res.send(user);
  }

  @httpPut("/profile", requireAuth)
  async updateProfile(
    @request() req: AuthRequest,
    @requestBody() body: UpdateUserDto,
    @response() res
  ) {
    const { firstName, lastName } = body;
    const user = await this.userService.updateProfile(req.userId!, {
      firstName,
      lastName,
    });
    res.send(user);
  }
}
