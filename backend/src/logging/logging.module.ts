import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { GlobalExceptionFilter } from './global-exception.filter.js';
import { createLoggerParams } from './logger.config.js';
import { RequestIdMiddleware } from './request-id.middleware.js';

/**
 * Structured logging, wired globally so no feature module opts in:
 * - nestjs-pino LoggerModule (pino-http auto access logging disabled —
 *   the API gateway owns HTTP access logs; this provides the request
 *   context that binds `request_id` and the root pino logger);
 * - RequestIdMiddleware for the `x-request_id` correlation contract;
 * - GlobalExceptionFilter so unhandled errors are logged with stacks.
 *
 * The pino logger becomes Nest's logger in main.ts via
 * `app.useLogger(app.get(Logger))`, which is what makes every
 * `new Logger(Context)` call in the codebase emit JSON.
 */
@Global()
@Module({
    imports: [LoggerModule.forRoot(createLoggerParams())],
    providers: [{ provide: APP_FILTER, useClass: GlobalExceptionFilter }],
})
export class LoggingModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(RequestIdMiddleware).forRoutes('*');
    }
}
