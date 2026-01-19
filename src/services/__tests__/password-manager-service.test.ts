import 'reflect-metadata';
import { PasswordManagerServiceImpl } from '../password-manager-service';

describe('PasswordManagerService', () => {
    let passwordManager: PasswordManagerServiceImpl;

    beforeAll(() => {
        // Create instance of service
        passwordManager = new PasswordManagerServiceImpl();
    });

    describe('toHash', () => {
        it('should hash a password', async () => {
            const password = 'Test123!';
            const hashed = await passwordManager.toHash(password);

            // Check that hash was created
            expect(hashed).toBeDefined();
            expect(typeof hashed).toBe('string');
            
            // Hash should be long (salt + hash)
            expect(hashed.length).toBeGreaterThan(100);
            
            // Hash should contain a dot (salt.hash format)
            expect(hashed).toContain('.');
        });

        it('should create different hashes for same password', async () => {
            const password = 'Test123!';
            
            const hash1 = await passwordManager.toHash(password);
            const hash2 = await passwordManager.toHash(password);

            // Different salts = different hashes
            expect(hash1).not.toBe(hash2);
        });
    });

    describe('compare', () => {
        it('should return true for correct password', async () => {
            const password = 'Test123!';
            const hashed = await passwordManager.toHash(password);

            const result = await passwordManager.compare(hashed, password);
            
            expect(result).toBe(true);
        });

        it('should return false for incorrect password', async () => {
            const password = 'Test123!';
            const hashed = await passwordManager.toHash(password);

            const result = await passwordManager.compare(hashed, 'WrongPassword');
            
            expect(result).toBe(false);
        });
    });
});
