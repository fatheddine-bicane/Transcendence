import { describe, expect, it } from 'vitest';
import {
    createLoggerParams,
    isLogSkipped,
    markLogged,
    REDACTED_PATHS,
    resolveRequestId,
} from './logger.config.js';

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('resolveRequestId', () => {
    it('reuses a valid incoming id', () => {
        expect(resolveRequestId('test-req-123')).toBe('test-req-123');
        expect(resolveRequestId('ABC_x-y_1')).toBe('ABC_x-y_1');
    });

    it('generates a UUID when the header is missing', () => {
        expect(resolveRequestId(undefined)).toMatch(UUID_PATTERN);
    });

    it('generates a UUID for unsafe or odd values', () => {
        expect(resolveRequestId('has space')).toMatch(UUID_PATTERN);
        expect(resolveRequestId('')).toMatch(UUID_PATTERN);
        expect(resolveRequestId(['a', 'b'])).toMatch(UUID_PATTERN);
        expect(resolveRequestId('a'.repeat(65))).toMatch(UUID_PATTERN);
    });
});

describe('markLogged / isLogSkipped', () => {
    it('flags the same instance without changing its identity', () => {
        const error = new Error('boom');
        const marked = markLogged(error);

        expect(marked).toBe(error);
        expect(isLogSkipped(marked)).toBe(true);
        // Non-enumerable: invisible to serialization and key listing.
        expect(Object.keys(marked)).not.toContain('logSkip');
        expect(JSON.stringify(marked)).not.toContain('logSkip');
    });

    it('returns false for ordinary values', () => {
        expect(isLogSkipped(new Error('boom'))).toBe(false);
        expect(isLogSkipped(null)).toBe(false);
        expect(isLogSkipped(undefined)).toBe(false);
        expect(isLogSkipped('logSkip')).toBe(false);
    });

    it('tolerates primitives without throwing', () => {
        expect(markLogged('x')).toBe('x');
        expect(isLogSkipped('x')).toBe(false);
    });
});

describe('createLoggerParams', () => {
    it('keeps HTTP access logging off and binds only the request id', () => {
        const opts = createLoggerParams({}).pinoHttp as Record<string, unknown>;

        expect(opts.autoLogging).toBe(false);
        expect(opts.quietReqLogger).toBe(true);
        expect(opts.customAttributeKeys).toEqual({ reqId: 'request_id' });
        expect(opts.level).toBe('info');
        expect(opts.base).toEqual({ service: 'backend' });
    });

    it('reads level and service name from the environment', () => {
        const opts = createLoggerParams({
            LOG_LEVEL: 'debug',
            SERVICE_NAME: 'web',
        }).pinoHttp as Record<string, unknown>;

        expect(opts.level).toBe('debug');
        expect(opts.base).toEqual({ service: 'web' });
    });

    it('redacts credential-looking keys', () => {
        for (const path of ['password', '*.password', 'token', 'cookie']) {
            expect(REDACTED_PATHS).toContain(path);
        }
        const opts = createLoggerParams({}).pinoHttp as Record<string, unknown>;
        expect(opts.redact).toBe(REDACTED_PATHS);
    });
});
