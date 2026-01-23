import { z } from 'zod';

// Password must be at least 8 characters with at least one uppercase, one lowercase, and one number
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

export const registerUserSchema = z.object({
    email: z.email({ message: 'Invalid email format' }),
    password: z
        .string()
        .regex(
            passwordRegex,
            'Password must be at least 8 characters with uppercase, lowercase, and number'
        ),
    firstName: z.string().min(1, 'First name is required'),
    lastName: z.string().min(1, 'Last name is required'),
});

export type RegisterUserDto = z.infer<typeof registerUserSchema>;

export const loginUserSchema = z.object({
    email: z.email({ message: 'Invalid email format' }),
    password: z.string().min(1, 'Password is required'),
});

export type LoginUserDto = z.infer<typeof loginUserSchema>;

export const updateProfileSchema = z.object({
    firstName: z.string().min(1, 'First name cannot be empty').optional(),
    lastName: z.string().min(1, 'Last name cannot be empty').optional(),
});

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;

export const refreshTokenSchema = z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
});

export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;

export const forgotPasswordSchema = z.object({
    email: z.email({ message: 'Invalid email format' }),
});

export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
    token: z.string().min(1, 'Reset token is required'),
    password: z
        .string()
        .regex(
            passwordRegex,
            'Password must be at least 8 characters with uppercase, lowercase, and number'
        ),
});

export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
        .string()
        .regex(
            passwordRegex,
            'Password must be at least 8 characters with uppercase, lowercase, and number'
        ),
});

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
