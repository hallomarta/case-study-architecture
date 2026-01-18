/**
 * DTO for resetting password with token
 */
export interface ResetPasswordDto {
  token: string;
  newPassword: string;
}
