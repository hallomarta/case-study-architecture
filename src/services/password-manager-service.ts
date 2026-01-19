import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { injectable } from "inversify";
import { promisify } from "util";

export interface PasswordManagerService {
  toHash(password: string): Promise<string>;
  compare(storedPassword: string, suppliedPassword: string): Promise<boolean>;
}

const scryptAsync = promisify(scrypt);

/**
 * A utility class to hash user password before storing in DB
 * and compares user supplied password with the stored hash
 */
@injectable()
export class PasswordManagerServiceImpl implements PasswordManagerService {
  private readonly keyLength = 64;
  private readonly saltLength = 16;

  async toHash(password: string) {
    const salt = randomBytes(this.saltLength).toString("hex");
    const derivedKey = (await scryptAsync(
      password,
      salt,
      this.keyLength,
    )) as Buffer;
    return `${salt}.${derivedKey.toString("hex")}`;
  }

  async compare(storedPassword: string, suppliedPassword: string) {
    const [salt, hashedPassword] = storedPassword.split(".");

    if (!salt || !hashedPassword) {
      return false;
    }

    const derivedKey = (await scryptAsync(
      suppliedPassword,
      salt,
      this.keyLength,
    )) as Buffer;

    const hashedBuffer = Buffer.from(hashedPassword, "hex");

    if (hashedBuffer.length !== derivedKey.length) {
      return false;
    }

    return timingSafeEqual(
      new Uint8Array(hashedBuffer),
      new Uint8Array(derivedKey),
    );
  }
}
