import { scrypt, randomBytes, timingSafeEqual } from 'crypto';
import { injectable } from 'inversify';
import { promisify } from 'util';

export interface PasswordManagerService {
    toHash(password: string): Promise<string>;
    compare(storedPassword: string, suppliedPassword: string): Promise<boolean>;
}

const scryptAsync = promisify(scrypt);

/**
 * Hashes passwords before storing in DB and compares a supplied
 * plaintext password against a stored hash.
 *
 * Hash format: <hex-salt>.<hex-hash>
 *   - salt: 32 random bytes
 *   - hash: 64-byte scrypt-derived key
 */
@injectable()
export class PasswordManagerServiceImpl implements PasswordManagerService {
    async toHash(password: string): Promise<string> {
        const salt = randomBytes(32);
        const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
        return `${salt.toString('hex')}.${derivedKey.toString('hex')}`;
    }

    async compare(
        storedPassword: string,
        suppliedPassword: string
    ): Promise<boolean> {
        const parts = storedPassword.split('.');
        if (parts.length !== 2) {
            return false;
        }

        const [saltHex, hashHex] = parts;

        if (saltHex.length !== 64 || hashHex.length !== 128) {
            return false;
        }

        const hexRegex = /^[0-9a-fA-F]+$/;
        if (!hexRegex.test(saltHex) || !hexRegex.test(hashHex)) {
            return false;
        }

        const salt = Buffer.from(saltHex, 'hex');
        const storedHash = Buffer.from(hashHex, 'hex');
        const derivedKey = (await scryptAsync(
            suppliedPassword,
            salt,
            64
        )) as Buffer;
        return timingSafeEqual(storedHash, derivedKey);
    }
}
