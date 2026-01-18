import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { injectable } from "inversify";
import { promisify } from "util";
import { PasswordManagerService } from "./password-manager-service.interface";

const scryptAsync = promisify<Buffer, Buffer, number, Buffer>(scrypt);

/**
 * A utility class to hash user password before storing in DB
 * and compares user supplied password with the stored hash
 */
@injectable()
export class PasswordManagerServiceImpl implements PasswordManagerService {
  /**
   * Key length for scrypt hash output (64 bytes = 512 bits)
   * 512-bit hashes provide strong security even against future quantum computing threats
   * This is double the recommended minimum (256 bits) for additional security margin
   */
  private readonly KEY_LENGTH = 64;

  /**
   * Salt length for password hashing (32 bytes = 256 bits)
   * 256-bit salts ensure sufficient entropy to prevent rainbow table attacks
   * Each password gets a unique random salt, making pre-computed hash tables useless
   */
  private readonly SALT_LENGTH = 32;

  async toHash(password: string): Promise<string> {
    if (!password || password.trim().length === 0) {
      throw new Error("Password cannot be empty");
    }

    const salt = randomBytes(this.SALT_LENGTH);
    const hash = (await scryptAsync(
      Buffer.from(password, "utf8"),
      salt,
      this.KEY_LENGTH
    )) as Buffer;

    return `${salt.toString("hex")}:${hash.toString("hex")}`;
  }

  async compare(
    storedPassword: string,
    suppliedPassword: string
  ): Promise<boolean> {
    if (!storedPassword || !suppliedPassword) {
      return false;
    }

    const parts = storedPassword.split(":");
    if (parts.length !== 2) {
      return false;
    }

    const [saltHex, storedHashHex] = parts;

    // Validate hex strings are not empty
    if (!saltHex || !storedHashHex) {
      return false;
    }

    try {
      const salt = Buffer.from(saltHex, "hex");
      const storedHash = Buffer.from(storedHashHex, "hex");

      // Validate hex strings were valid (Buffer.from throws if invalid)
      // Also ensure expected lengths
      if (salt.length !== this.SALT_LENGTH) {
        return false;
      }

      const suppliedHash = (await scryptAsync(
        Buffer.from(suppliedPassword, "utf8"),
        salt,
        this.KEY_LENGTH
      )) as Buffer;

      if (suppliedHash.length !== storedHash.length) {
        return false;
      }

      return timingSafeEqual(suppliedHash, storedHash);
    } catch (error: unknown) {
      // Invalid hex format or other error during processing
      return false;
    }
  }
}
