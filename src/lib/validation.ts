export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
    if (!email || email.length > 255 || !EMAIL_REGEX.test(email)) {
        return 'A valid email address is required';
    }
    return null;
}

export function validatePassword(password: string): string | null {
    if (!password || password.length < 8) {
        return 'Password must be at least 8 characters long';
    }
    if (password.length > 128) {
        return 'Password must not exceed 128 characters';
    }
    if (!/[A-Z]/.test(password)) {
        return 'Password must contain at least one uppercase letter';
    }
    if (!/[a-z]/.test(password)) {
        return 'Password must contain at least one lowercase letter';
    }
    if (!/[0-9]/.test(password)) {
        return 'Password must contain at least one numeric digit';
    }
    return null;
}

export function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

export function normalizeName(name: string): string {
    return name.trim();
}

export function isValidName(name: unknown): name is string {
    return (
        typeof name === 'string' &&
        name.trim().length > 0 &&
        name.trim().length <= 100
    );
}
