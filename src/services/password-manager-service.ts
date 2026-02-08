import { randomBytes, timingSafeEqual, scrypt as scryptCb } from 'crypto';
import { injectable } from 'inversify';

export interface PasswordManagerService {
    toHash(password: string): Promise<string>;
    compare(storedPassword: string, suppliedPassword: string): Promise<boolean>;
}

const KEY_LENGTH = 64;

/** Promisified scrypt with explicit options */
function scryptAsync(password: string, salt: string, keylen: number): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        scryptCb(password, salt, keylen, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
            if (err) reject(err);
            else resolve(derivedKey);
        });
    });
}

/**
 * A utility class to hash user password before storing in DB
 * and compares user supplied password with the stored hash.
 *
 * Format: <hash>.<salt>
 */
@injectable()
export class PasswordManagerServiceImpl implements PasswordManagerService {
    async toHash(password: string): Promise<string> {
        const salt = randomBytes(16).toString('hex');
        const buf = await scryptAsync(password, salt, KEY_LENGTH);
        return `${buf.toString('hex')}.${salt}`;
    }

    async compare(
        storedPassword: string,
        suppliedPassword: string,
    ): Promise<boolean> {
        const [hashedPassword, salt] = storedPassword.split('.');
        const buf = await scryptAsync(suppliedPassword, salt, KEY_LENGTH);
        return timingSafeEqual(buf, Buffer.from(hashedPassword, 'hex'));
    }
}
