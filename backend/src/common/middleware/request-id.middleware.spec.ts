import { describe, expect, it, vi } from 'vitest';
import { RequestIdMiddleware } from './request-id.middleware.js';

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function runMiddleware(headers: Record<string, string | string[] | undefined>) {
    const middleware = new RequestIdMiddleware();
    const req: { id?: string; headers: typeof headers } = {
        id: undefined,
        headers,
    };
    const res = { setHeader: vi.fn() };
    const next = vi.fn();

    middleware.use(req as never, res as never, next);

    return { req, res, next };
}

describe('RequestIdMiddleware', () => {
    it('reuses a valid x-request-id and echoes it in the response header', () => {
        const { req, res, next } = runMiddleware({
            'x-request-id': 'test-req-123',
        });

        expect(req.id).toBe('test-req-123');
        expect(res.setHeader).toHaveBeenCalledWith(
            'x-request-id',
            'test-req-123',
        );
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('generates a UUID when the header is missing or invalid', () => {
        const missing = runMiddleware({});
        expect(missing.req.id).toMatch(UUID_PATTERN);
        expect(missing.res.setHeader).toHaveBeenCalledWith(
            'x-request-id',
            missing.req.id,
        );

        const invalid = runMiddleware({ 'x-request-id': 'not a valid id' });
        expect(invalid.req.id).toMatch(UUID_PATTERN);
        expect(invalid.req.id).not.toBe('not a valid id');
    });
});
