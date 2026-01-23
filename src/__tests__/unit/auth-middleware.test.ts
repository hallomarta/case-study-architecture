import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import {
    type AuthenticatedRequest,
    authMiddleware,
} from '../../middleware/auth.middleware';

describe('AuthMiddleware', () => {
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let mockNext: NextFunction;
    let jsonMock: jest.Mock;
    let statusMock: jest.Mock;

    const jwtSecret = process.env.JWT_SECRET || 'test-jwt-secret';

    beforeEach(() => {
        jsonMock = jest.fn();
        statusMock = jest.fn().mockReturnValue({ json: jsonMock });

        mockRequest = {
            headers: {},
        };
        mockResponse = {
            status: statusMock,
            json: jsonMock,
        };
        mockNext = jest.fn();
    });

    it('should return 401 when Authorization header is missing', () => {
        authMiddleware(
            mockRequest as Request,
            mockResponse as Response,
            mockNext
        );

        expect(statusMock).toHaveBeenCalledWith(401);
        expect(jsonMock).toHaveBeenCalledWith({
            error: 'Authorization token required',
        });
        expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when Authorization header does not start with Bearer', () => {
        mockRequest.headers = { authorization: 'Basic sometoken' };

        authMiddleware(
            mockRequest as Request,
            mockResponse as Response,
            mockNext
        );

        expect(statusMock).toHaveBeenCalledWith(401);
        expect(jsonMock).toHaveBeenCalledWith({
            error: 'Authorization token required',
        });
        expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 for invalid token', () => {
        mockRequest.headers = { authorization: 'Bearer invalidtoken' };

        authMiddleware(
            mockRequest as Request,
            mockResponse as Response,
            mockNext
        );

        expect(statusMock).toHaveBeenCalledWith(401);
        expect(jsonMock).toHaveBeenCalledWith({ error: 'Invalid token' });
        expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 for expired token', () => {
        const expiredToken = jwt.sign(
            { userId: 'test-id', email: 'test@example.com' },
            jwtSecret,
            { expiresIn: -10 } // Already expired
        );
        mockRequest.headers = { authorization: `Bearer ${expiredToken}` };

        authMiddleware(
            mockRequest as Request,
            mockResponse as Response,
            mockNext
        );

        expect(statusMock).toHaveBeenCalledWith(401);
        expect(jsonMock).toHaveBeenCalledWith({ error: 'Token expired' });
        expect(mockNext).not.toHaveBeenCalled();
    });

    it('should call next() and attach user for valid token', () => {
        const payload = { userId: 'test-id', email: 'test@example.com' };
        const validToken = jwt.sign(payload, jwtSecret, { expiresIn: '1h' });
        mockRequest.headers = { authorization: `Bearer ${validToken}` };

        authMiddleware(
            mockRequest as Request,
            mockResponse as Response,
            mockNext
        );

        expect(mockNext).toHaveBeenCalled();
        expect(statusMock).not.toHaveBeenCalled();

        const authenticatedReq = mockRequest as AuthenticatedRequest;
        expect(authenticatedReq.user.userId).toBe(payload.userId);
        expect(authenticatedReq.user.email).toBe(payload.email);
    });
});
