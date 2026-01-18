import { PasswordManagerServiceImpl } from '../password-manager-service';

describe('PasswordManagerService', () => {
    let passwordManager: PasswordManagerServiceImpl;

    beforeEach(() => {
        passwordManager = new PasswordManagerServiceImpl();
    });

    describe('toHash', () => {
        it('should hash a password and return a string in format salt:hash', async () => {
            const password = 'testPassword123';
            const hash = await passwordManager.toHash(password);

            expect(hash).toBeDefined();
            expect(typeof hash).toBe('string');
            expect(hash).toMatch(/^[a-f0-9]+:[a-f0-9]+$/);
            const parts = hash.split(':');
            expect(parts.length).toBe(2);
            expect(parts[0].length).toBe(64); // 32 bytes = 64 hex chars
            expect(parts[1].length).toBe(128); // 64 bytes = 128 hex chars
        });

        it('should hash the same password twice and yield different stored strings (different salts)', async () => {
            const password = 'samePassword123';
            const hash1 = await passwordManager.toHash(password);
            const hash2 = await passwordManager.toHash(password);

            expect(hash1).not.toBe(hash2);
            expect(hash1.split(':')[0]).not.toBe(hash2.split(':')[0]); // Different salts
        });

        it('should throw an error when password is empty', async () => {
            await expect(passwordManager.toHash('')).rejects.toThrow(
                'Password cannot be empty'
            );
        });

        it('should throw an error when password is only whitespace', async () => {
            await expect(passwordManager.toHash('   ')).rejects.toThrow(
                'Password cannot be empty'
            );
        });

        it('should throw an error when password is null', async () => {
            await expect(
                passwordManager.toHash(null as unknown as string)
            ).rejects.toThrow('Password cannot be empty');
        });

        it('should throw an error when password is undefined', async () => {
            await expect(
                passwordManager.toHash(undefined as unknown as string)
            ).rejects.toThrow('Password cannot be empty');
        });
    });

    describe('compare', () => {
        it('should return true for correct password', async () => {
            const password = 'correctPassword123';
            const storedHash = await passwordManager.toHash(password);

            const result = await passwordManager.compare(storedHash, password);

            expect(result).toBe(true);
        });

        it('should return false for incorrect password', async () => {
            const password = 'correctPassword123';
            const wrongPassword = 'wrongPassword456';
            const storedHash = await passwordManager.toHash(password);

            const result = await passwordManager.compare(
                storedHash,
                wrongPassword
            );

            expect(result).toBe(false);
        });

        it('should return false when storedPassword is null', async () => {
            const result = await passwordManager.compare(
                null as unknown as string,
                'somePassword'
            );

            expect(result).toBe(false);
        });

        it('should return false when storedPassword is undefined', async () => {
            const result = await passwordManager.compare(
                undefined as unknown as string,
                'somePassword'
            );

            expect(result).toBe(false);
        });

        it('should return false when suppliedPassword is null', async () => {
            const storedHash = await passwordManager.toHash('somePassword');

            const result = await passwordManager.compare(
                storedHash,
                null as unknown as string
            );

            expect(result).toBe(false);
        });

        it('should return false when suppliedPassword is undefined', async () => {
            const storedHash = await passwordManager.toHash('somePassword');

            const result = await passwordManager.compare(
                storedHash,
                undefined as unknown as string
            );

            expect(result).toBe(false);
        });

        it('should return false for invalid stored password format (no colon)', async () => {
            const result = await passwordManager.compare(
                'invalidformat',
                'somePassword'
            );

            expect(result).toBe(false);
        });

        it('should return false for invalid stored password format (multiple colons)', async () => {
            const result = await passwordManager.compare(
                'salt:hash:extra',
                'somePassword'
            );

            expect(result).toBe(false);
        });

        it('should return false for invalid stored password format (empty salt)', async () => {
            const result = await passwordManager.compare(
                ':hash',
                'somePassword'
            );

            expect(result).toBe(false);
        });

        it('should return false for invalid stored password format (empty hash)', async () => {
            const result = await passwordManager.compare(
                'salt:',
                'somePassword'
            );

            expect(result).toBe(false);
        });

        it('should return false for invalid hex format in stored password', async () => {
            const result = await passwordManager.compare(
                'invalidhex:hash',
                'somePassword'
            );

            expect(result).toBe(false);
        });

        it('should return false when salt length is incorrect', async () => {
            // Create a hash with wrong salt length (16 bytes instead of 32)
            const shortSalt = Buffer.alloc(16).toString('hex');
            const hash = Buffer.alloc(64).toString('hex');
            const invalidHash = `${shortSalt}:${hash}`;

            const result = await passwordManager.compare(
                invalidHash,
                'somePassword'
            );

            expect(result).toBe(false);
        });

        it('should handle comparison with different password lengths correctly', async () => {
            const password1 = 'short';
            const password2 = 'veryLongPassword123456789';
            const storedHash = await passwordManager.toHash(password1);

            const result = await passwordManager.compare(storedHash, password2);

            expect(result).toBe(false);
        });

        it('should correctly compare passwords with special characters', async () => {
            const password = 'P@ssw0rd!#$%^&*()';
            const storedHash = await passwordManager.toHash(password);

            const result = await passwordManager.compare(storedHash, password);

            expect(result).toBe(true);
        });

        it('should correctly compare unicode passwords', async () => {
            const password = '密码123🔒';
            const storedHash = await passwordManager.toHash(password);

            const result = await passwordManager.compare(storedHash, password);

            expect(result).toBe(true);
        });
    });
});
