import { injectable } from "inversify";
import * as bcrypt from "bcrypt";

@injectable()
export class PasswordManagerService {
    private readonly saltRounds = 10;

    async toHash(password: string): Promise<string> {
        const normalizedPassword = password.trim();
        const salt = await bcrypt.genSalt(this.saltRounds); // random salt
        return bcrypt.hash(normalizedPassword, salt);
    }

    async compare(
        storedPassword: string,
        suppliedPassword: string
    ): Promise<boolean> {
        return bcrypt.compare(suppliedPassword, storedPassword);
    }
}
