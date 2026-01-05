import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { injectable } from "inversify";

const scryptAsync = promisify(scrypt);

export interface IPasswordManagerService {
  toHash(password: string): Promise<string>;
  compare(storedPassword: string, suppliedPassword: string): Promise<boolean>;
}

@injectable()
export class PasswordManagerService implements IPasswordManagerService {
  async toHash(password: string): Promise<string> {
    const salt = randomBytes(8).toString("hex");
    const buf = (await scryptAsync(password, salt, 64)) as Buffer;
    return `${buf.toString("hex")}.${salt}`;
  }

  async compare(stored: string, supplied: string): Promise<boolean> {
    const [hashedPassword, salt] = stored.split(".");
    if (!hashedPassword || !salt) return false;

    const buf = (await scryptAsync(supplied, salt, 64)) as Buffer;

    return timingSafeEqual(
      Uint8Array.from(Buffer.from(hashedPassword, "hex")),
      Uint8Array.from(buf)
    );
  }
}
