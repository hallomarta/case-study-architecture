import { Request } from "express";
import { plainToInstance } from "class-transformer";
import { validate, IsEmail, IsString, MinLength } from "class-validator";
import {
    controller,
    httpGet,
    httpPost,
    httpPut,
    request,
    requestParam,
} from "inversify-express-utils";
import { inject } from "inversify";

import { BaseController } from "../lib/base-controller";
import { TYPES } from "../lib/types";
import { UserService } from "../services";
import { UserRegistrationRequest } from "../lib/dtos";
import { UserUpdateRequest } from "../lib/dtos/requests/user-update-request";


class UserAuthenticationRequest {
  @IsEmail()
      email!: string;

  @IsString()
  @MinLength(1)
      password!: string;
}

@controller("/users")
export class UserController extends BaseController {
    constructor(
    @inject(TYPES.UserService) private readonly userService: UserService
    ) {
        super();
    }

  @httpPost("/register")
    async register(@request() requestObject: Request) {
        const userRegistrationRequestDto = plainToInstance(
            UserRegistrationRequest,
            requestObject.body
        );

        const validationErrors = await validate(userRegistrationRequestDto);

        if (validationErrors.length > 0) {
            return this.json(
                { errors: this.formatValidationErrors(validationErrors) },
                400
            );
        }

        const registrationResult = await this.userService.register(
            userRegistrationRequestDto
        );

        if (!registrationResult.ok) {
            if (registrationResult.reason === "EMAIL_ALREADY_EXISTS") {
                return this.json(
                    {
                        errors: [
                            {
                                msg: "Email is already registered",
                                param: "email",
                                location: "body",
                            },
                        ],
                    },
                    409
                );
            }

            return this.json(
                {
                    errors: [
                        { msg: "Registration failed", param: "register", location: "body" },
                    ],
                },
                400
            );
        }

        return this.json({ user: registrationResult.user }, 201);
    }

  @httpPost("/login")
  async authenticate(@request() requestObject: Request) {
      const userAuthenticationRequestDto = plainToInstance(
          UserAuthenticationRequest,
          requestObject.body
      );

      const validationErrors = await validate(userAuthenticationRequestDto, {
          whitelist: true,
          forbidNonWhitelisted: true,
      });

      if (validationErrors.length > 0) {
          return this.json(
              { errors: this.formatValidationErrors(validationErrors) },
              400
          );
      }

      try {
          const authenticationResult = await this.userService.authenticate(
              userAuthenticationRequestDto.email,
              userAuthenticationRequestDto.password
          );

          return this.json(authenticationResult, 200);
      } catch (error: any) {
          if (error?.message === "INVALID_CREDENTIALS") {
              return this.json(
                  {
                      errors: [
                          {
                              msg: "Invalid email or password",
                              param: "authenticate",
                              location: "body",
                          },
                      ],
                  },
                  401
              );
          }

          if (error?.message === "JWT_SECRET_NOT_CONFIGURED") {
              return this.json(
                  {
                      errors: [
                          {
                              msg: "Authentication is temporarily unavailable",
                              param: "authenticate",
                              location: "body",
                          },
                      ],
                  },
                  500
              );
          }

          return this.json(
              {
                  errors: [
                      {
                          msg: "Authentication failed",
                          param: "authenticate",
                          location: "body",
                      },
                  ],
              },
              400
          );
      }
  }

  @httpGet("/:userId")
  async getProfile(@requestParam("userId") userId: string) {
      try {
          const publicUserProfile = await this.userService.getProfile(userId);
          return this.json({ user: publicUserProfile }, 200);
      } catch (error: any) {
          if (error?.message === "USER_NOT_FOUND") {
              return this.json(
                  {
                      errors: [
                          { msg: "User not found", param: "userId", location: "params" },
                      ],
                  },
                  404
              );
          }

          return this.json(
              {
                  errors: [
                      {
                          msg: "Failed to load profile",
                          param: "userId",
                          location: "params",
                      },
                  ],
              },
              400
          );
      }
  }

  @httpPut("/:userId")
  async updateProfile(
    @requestParam("userId") userId: string,
    @request() requestObject: Request
  ) {
      const updateUserDtoCandidate = plainToInstance(
          UserUpdateRequest,
          requestObject.body
      );

      const validationErrors = await validate(updateUserDtoCandidate, {
          whitelist: true,
          forbidNonWhitelisted: true,
          skipMissingProperties: true,
          forbidUnknownValues: false,
      });

      if (validationErrors.length > 0) {
          return this.json(
              { errors: this.formatValidationErrors(validationErrors) },
              400
          );
      }

      try {
          const updatedPublicUserProfile = await this.userService.updateProfile(
              userId,
              updateUserDtoCandidate
          );
          return this.json({ user: updatedPublicUserProfile }, 200);
      } catch (error: any) {
          if (error?.message === "USER_NOT_FOUND") {
              return this.json(
                  {
                      errors: [
                          { msg: "User not found", param: "userId", location: "params" },
                      ],
                  },
                  404
              );
          }

          return this.json(
              {
                  errors: [
                      {
                          msg: "Failed to update profile",
                          param: "userId",
                          location: "params",
                      },
                  ],
              },
              400
          );
      }
  }

  private formatValidationErrors(validationErrors: any[]) {
      return validationErrors.flatMap((validationError) =>
          Object.values(validationError.constraints ?? {}).map((message) => ({
              msg: message,
              param: validationError.property,
              location: "body",
          }))
      );
  }
}
