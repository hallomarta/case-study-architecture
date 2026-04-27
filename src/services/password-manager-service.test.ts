import 'reflect-metadata';
import { PasswordManagerServiceImpl } from './password-manager-service';

describe('PasswordManagerService', () => {
    let service: PasswordManagerServiceImpl;

    beforeEach(() => {
        service = new PasswordManagerServiceImpl();
    });

    describe('toHash', () => {
        it('returns a string in <hex-salt>.<hex-hash> format', async () => {
            const hash = await service.toHash('MyPassword1');

            expect(typeof hash).toBe('string');
            const parts = hash.split('.');
            expect(parts).toHaveLength(2);

            const [saltHex, hashHex] = parts;
            // 32-byte salt → 64 hex chars
            expect(saltHex).toHaveLength(64);
            expect(saltHex).toMatch(/^[0-9a-f]+$/);
            // 64-byte key → 128 hex chars
            expect(hashHex).toHaveLength(128);
            expect(hashHex).toMatch(/^[0-9a-f]+$/);
        });

        it('produces a different hash each call (unique salts)', async () => {
            const hash1 = await service.toHash('MyPassword1');
            const hash2 = await service.toHash('MyPassword1');
            expect(hash1).not.toBe(hash2);
        });
    });

    describe('compare', () => {
        it('returns true when the supplied password matches the stored hash', async () => {
            const password = 'MyPassword1';
            const storedHash = await service.toHash(password);
            const result = await service.compare(storedHash, password);
            expect(result).toBe(true);
        });

        it('returns false when the supplied password does not match the stored hash', async () => {
            const storedHash = await service.toHash('MyPassword1');
            const result = await service.compare(storedHash, 'WrongPassword1');
            expect(result).toBe(false);
        });

        it('returns false for an empty string when the hash was created from a non-empty password', async () => {
            const storedHash = await service.toHash('MyPassword1');
            const result = await service.compare(storedHash, '');
            expect(result).toBe(false);
        });

        it('returns false when compare("", "Password1") is called', async () => {
            const result = await service.compare('', 'Password1');
            expect(result).toBe(false);
        });

        it('returns false when compare("not-a-hash", "Password1") is called', async () => {
            const result = await service.compare('not-a-hash', 'Password1');
            expect(result).toBe(false);
        });

        it('returns false when wrong number of hash segments are present', async () => {
            const result = await service.compare('abc.def.ghi', 'Password1');
            expect(result).toBe(false);
        });

        it('returns false for non-hex salt', async () => {
            const validHash = await service.toHash('Password1');
            const [, hashPart] = validHash.split('.');
            const invalidSalt = 'z'.repeat(64);
            const result = await service.compare(
                `${invalidSalt}.${hashPart}`,
                'Password1'
            );
            expect(result).toBe(false);
        });

        it('returns false for non-hex hash', async () => {
            const validHash = await service.toHash('Password1');
            const [saltPart] = validHash.split('.');
            const invalidHash = 'z'.repeat(128);
            const result = await service.compare(
                `${saltPart}.${invalidHash}`,
                'Password1'
            );
            expect(result).toBe(false);
        });

        it('returns false for short salt', async () => {
            const validHash = await service.toHash('Password1');
            const [, hashPart] = validHash.split('.');
            const shortSalt = 'a'.repeat(62);
            const result = await service.compare(
                `${shortSalt}.${hashPart}`,
                'Password1'
            );
            expect(result).toBe(false);
        });

        it('returns false for short hash', async () => {
            const validHash = await service.toHash('Password1');
            const [saltPart] = validHash.split('.');
            const shortHash = 'a'.repeat(126);
            const result = await service.compare(
                `${saltPart}.${shortHash}`,
                'Password1'
            );
            expect(result).toBe(false);
        });
    });
});
