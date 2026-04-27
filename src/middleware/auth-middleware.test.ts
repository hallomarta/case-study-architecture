import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { authMiddleware } from './auth-middleware';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TEST_SECRET = 'test-secret-key';

function buildToken(
    payload: Record<string, unknown>,
    secret: string = TEST_SECRET,
    options: jwt.SignOptions = {}
): string {
    return jwt.sign(payload, secret, {
        algorithm: 'HS256',
        issuer: 'case-study-api',
        audience: 'case-study-users',
        ...options,
    });
}

function makeValidToken(overrides: Record<string, unknown> = {}): string {
    const nowSeconds = Math.floor(Date.now() / 1000);
    return buildToken({
        userId: 'user-uuid-1',
        email: 'alice@example.com',
        iat: nowSeconds,
        exp: nowSeconds + 3600,
        ...overrides,
    });
}

function makeExpiredToken(): string {
    const past = Math.floor(Date.now() / 1000) - 3600;
    return buildToken({
        userId: 'user-uuid-1',
        email: 'alice@example.com',
        iat: past - 3600,
        exp: past,
    });
}

// ─── Mock Express objects ─────────────────────────────────────────────────────

function makeMockReq(authHeader?: string): Partial<Request> {
    return {
        headers: authHeader ? { authorization: authHeader } : {},
    };
}

function makeMockRes(): {
    res: Partial<Response>;
    statusCode: number | undefined;
    body: unknown;
} {
    const ctx: { statusCode: number | undefined; body: unknown } = {
        statusCode: undefined,
        body: undefined,
    };
    const res: Partial<Response> = {
        locals: {},
        status: jest.fn().mockImplementation((code: number) => {
            ctx.statusCode = code;
            return res;
        }),
        json: jest.fn().mockImplementation((data: unknown) => {
            ctx.body = data;
            return res;
        }),
    };
    return { res, ...ctx };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('authMiddleware', () => {
    let next: jest.MockedFunction<NextFunction>;
    let originalEnv: NodeJS.ProcessEnv;

    beforeEach(() => {
        next = jest.fn();
        originalEnv = { ...process.env };
        process.env.JWT_SECRET = TEST_SECRET;
    });

    afterEach(() => {
        process.env = originalEnv;
        jest.clearAllMocks();
    });

    // ── Requirement 5.1 — valid token ─────────────────────────────────────────

    describe('valid token', () => {
        it('calls next() and attaches the decoded payload to res.locals.user', () => {
            const token = makeValidToken();
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).toHaveBeenCalledTimes(1);
            expect(res.locals).toMatchObject({
                user: {
                    userId: 'user-uuid-1',
                    email: 'alice@example.com',
                },
            });
            expect(res.status).not.toHaveBeenCalled();
        });

        it('does not call res.status or res.json on a valid token', () => {
            const token = makeValidToken();
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(res.status).not.toHaveBeenCalled();
            expect(res.json).not.toHaveBeenCalled();
        });
    });

    // ── Requirement 5.2 — missing / malformed token ───────────────────────────

    describe('missing Authorization header', () => {
        it('returns 401 with { error: "Unauthorized" } when no header is present', () => {
            const req = makeMockReq();
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('returns 401 when Authorization header is present but not Bearer scheme', () => {
            const req = makeMockReq('Basic dXNlcjpwYXNz');
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });
    });

    describe('malformed token', () => {
        it('returns 401 with { error: "Unauthorized" } for a token with wrong number of segments', () => {
            const req = makeMockReq('Bearer not.a.valid.jwt.token');
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('returns 401 with { error: "Unauthorized" } for a token with invalid signature', () => {
            const token = buildToken(
                {
                    userId: 'user-uuid-1',
                    email: 'alice@example.com',
                    exp: Math.floor(Date.now() / 1000) + 3600,
                },
                'wrong-secret'
            );
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('returns 401 with { error: "Unauthorized" } for a completely random string', () => {
            const req = makeMockReq('Bearer thisisnotavalidtoken');
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('returns 401 with { error: "Unauthorized" } for a token signed with an unexpected algorithm', () => {
            // RS256 requires a private key, but we can simulate by manually building a token
            // or just using another HMAC one if jsonwebtoken allows us to bypass locally.
            // Actually, we want to test that jwt.verify rejects it because of algorithms: ['HS256']
            const token = jwt.sign(
                { userId: '1', email: 'a@b.com' },
                TEST_SECRET,
                { algorithm: 'HS384' }
            );
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });
    });

    // ── Requirement 5.3 — expired token ──────────────────────────────────────

    describe('expired token', () => {
        it('returns 401 with { error: "Token expired" } for an expired token', () => {
            const token = makeExpiredToken();
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Token expired' });
        });
    });

    // ── Payload Validation ────────────────────────────────────────────────────

    describe('payload validation', () => {
        it('rejects string payloads', () => {
            const token = jwt.sign('just-a-string', TEST_SECRET);
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('rejects payloads with missing userId', () => {
            const token = buildToken({ email: 'alice@example.com' });
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('rejects payloads with missing email', () => {
            const token = buildToken({ userId: 'user-1' });
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('rejects payloads with empty userId', () => {
            const token = buildToken({
                userId: '',
                email: 'alice@example.com',
            });
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('rejects payloads where userId is not a string', () => {
            const token = buildToken({
                userId: 123,
                email: 'alice@example.com',
            });
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('rejects payloads where email is not a string', () => {
            const token = buildToken({ userId: 'user-1', email: true });
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });

        it('rejects payloads with empty email', () => {
            const token = buildToken({ userId: 'user-1', email: '' });
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });
    });

    // ── Missing JWT Secret ───────────────────────────────────────────────────

    describe('missing JWT_SECRET', () => {
        it('returns 401 when JWT_SECRET is missing from environment', () => {
            delete process.env.JWT_SECRET;
            const token = makeValidToken();
            const req = makeMockReq(`Bearer ${token}`);
            const { res } = makeMockRes();

            authMiddleware(req as Request, res as Response, next);

            expect(next).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        });
    });
});
