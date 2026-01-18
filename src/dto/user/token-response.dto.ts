/**
 * DTO for token response (login and refresh endpoints)
 */
export interface TokenResponseDto {
  accessToken: string;
  refreshToken: string;
}
