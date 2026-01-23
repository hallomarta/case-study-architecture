import { PasswordManagerServiceImpl } from '../../services/password-manager-service';

describe('PasswordManagerService', () => {
    let passwordManager: PasswordManagerServiceImpl;

    beforeEach(() => {
        passwordManager = new PasswordManagerServiceImpl();
    });

    describe('toHash', () => {
        it('should create a valid hash with salt separator', async () => {
            const password = 'TestPassword123';
            const hash = await passwordManager.toHash(password);

            expect(hash).toContain('.');
            const [hashedPart, salt] = hash.split('.');
            expect(hashedPart).toBeDefined();
            expect(hashedPart.length).toBeGreaterThan(0);
            expect(salt).toBeDefined();
            expect(salt.length).toBe(32); // 16 bytes = 32 hex chars
        });

        it('should produce unique hashes for the same password', async () => {
            const password = 'TestPassword123';
            const hash1 = await passwordManager.toHash(password);
            const hash2 = await passwordManager.toHash(password);

            expect(hash1).not.toBe(hash2);
        });
    });

    describe('compare', () => {
        it('should return true for matching password', async () => {
            const password = 'TestPassword123';
            const hash = await passwordManager.toHash(password);

            const result = await passwordManager.compare(hash, password);

            expect(result).toBe(true);
        });

        it('should return false for non-matching password', async () => {
            const password = 'TestPassword123';
            const wrongPassword = 'WrongPassword456';
            const hash = await passwordManager.toHash(password);

            const result = await passwordManager.compare(hash, wrongPassword);

            expect(result).toBe(false);
        });

        it('should return false for malformed stored password (no separator)', async () => {
            const malformedHash = 'noseparatorhere';

            const result = await passwordManager.compare(
                malformedHash,
                'anypassword'
            );

            expect(result).toBe(false);
        });

        it('should return false for empty stored password', async () => {
            const result = await passwordManager.compare('', 'anypassword');

            expect(result).toBe(false);
        });
    });
});
