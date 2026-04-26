import { Request, Response, NextFunction } from 'express';
import { createHmac } from 'crypto';
import { authMiddleware } from './auth-middleware';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TEST_SECRET = 'test-secret-key';

function base64UrlEncode(input: string): string {
    return Buffer.from(input)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

function buildToken(
    payload: Record<string, unknown>,
    secret: string = TEST_SECRET,
): string {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64UrlEncode(JSON.stringify(payload));
    const signingInput = `${header}.${body}`;
    const signature = createHmac('sha256', secret)
        .update(signingInput)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    return `${signingInput}.${signature}`;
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

function makeMockRes(): { res: Partial<Response>; statusCode: number | undefined; body: unknown } {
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

    beforeEach(() => {
        next = jest.fn();
        process.env.JWT_SECRET = TEST_SECRET;
    });

    afterEach(() => {
        delete process.env.JWT_SECRET;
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
            expect(res.locals!.user).toMatchObject({
                userId: 'user-uuid-1',
                email: 'alice@example.com',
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
            const { res, statusCode, body } = makeMockRes();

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
                { userId: 'user-uuid-1', email: 'alice@example.com', exp: Math.floor(Date.now() / 1000) + 3600 },
                'wrong-secret',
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
});
