import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

export class PasswordManagerService {
  private readonly keyLength = 64;

  async toHash(password: string): Promise<string> {
    const salt = randomBytes(16).toString("hex");
    const buf = (await scryptAsync(password, salt, this.keyLength)) as Buffer;

    return `${buf.toString("hex")}$${salt}`;
  }

  async compare(
    storedPassword: string,
    suppliedPassword: string
  ): Promise<boolean> {
    try {
      const [hashedPassword, salt] = storedPassword.split("$");

      if (!salt) {
        throw new Error("Salt not found in stored password");
      }

      const buf = (await scryptAsync(
        suppliedPassword,
        salt,
        this.keyLength
      )) as Buffer;
      return timingSafeEqual(Buffer.from(hashedPassword, "hex"), buf);
    } catch (error) {
      console.error("Comparison error:", error);
      return false;
    }
  }
}
