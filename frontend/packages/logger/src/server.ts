import 'server-only';
import pino, { type Logger, type LoggerOptions } from 'pino';
import { REDACTED_PATHS } from './schema.js';

export type { Logger };

/**
 * Server-side logger (Node runtime: Server Components, Route Handlers,
 * Server Actions). Config mirrors the backend's nestjs-pino setup so
 * every line parses identically in ELK — single-line JSON on stdout,
 * string `level`, ISO `time`, flat business fields.
 *
 * Guarded by `server-only`: importing this entry point into client code
 * is a build error, which is the #1 pino-in-Next footgun.
 */
export function createLogger(service: string): Logger {
    // Defaults are the canonical machine-readable shape. Development
    // then swaps in pino-pretty (see below).
    const options: LoggerOptions = {
        level: process.env.LOG_LEVEL ?? 'info',
        timestamp: pino.stdTimeFunctions.isoTime,
        formatters: {
            level: (label: string) => ({ level: label }),
        },
        base: { service },
        redact: REDACTED_PATHS,
    };

    // Pretty printing is a development convenience only. In every other
    // environment logs stay single-line JSON — the exact shape ELK
    // parses. pino-pretty reads pino's default numeric levels and epoch
    // time, so the JSON formatters do not apply here.
    if (process.env.NODE_ENV === 'development') {
        options.transport = {
            target: 'pino-pretty',
            options: {
                colorize: true,
                translateTime: 'SYS:standard',
            },
        };
        delete options.timestamp;
        delete options.formatters;
    }

    return pino(options);
}
