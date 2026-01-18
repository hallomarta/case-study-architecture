import { scrypt, randomBytes } from 'crypto';
import { injectable } from 'inversify';
import { promisify } from 'util';

export interface PasswordManagerService {
  toHash(password: string): Promise<string>;
  compare(storedPassword: string, suppliedPassword: string): Promise<boolean>;
}

const scryptAsync = promisify(scrypt);

// /**
//  * A utility class to hash user password before storing in DB
//  * and compares user supplied passowrd with the stored hash
//  */
@injectable()
export class PasswordManagerServiceImpl implements PasswordManagerService {
    /**
     * Hash a password with a random salt
     * @param password - Plain text password
     * @returns Hashed password in format: salt.hash
     */
    async toHash(password: string) {
        const salt = randomBytes(32).toString('hex');
        const buf = (await scryptAsync(password, salt, 64)) as Buffer;
        const hash = buf.toString('hex');
        return `${salt}.${hash}`;
    }

    /**
     * Compare a supplied password with stored hash
     * @param storedPassword - The hashed password from database (format: salt.hash)
     * @param suppliedPassword - Plain text password from user
     * @returns true if passwords match, false otherwise
     */
    async compare(storedPassword: string, suppliedPassword: string) {
        const [salt, storedHash] = storedPassword.split('.');
        const buf = (await scryptAsync(suppliedPassword, salt, 64)) as Buffer;
        const suppliedHash = buf.toString('hex');

        return storedHash === suppliedHash;
    }
}
