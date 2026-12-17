import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule, ObserveInstrument } from './app.module.js';
import cookieParser from 'cookie-parser';

async function bootstrap() {
    // Every `new Logger(Context)` in the codebase emits one JSON object
    // per line to stdout — the exact format ELK (Filebeat/Elastic Agent)
    // ingests natively. bufferLogs flushes Nest's own startup logs
    // through the same logger instead of the default console format.
    const app = await NestFactory.create(AppModule, {
        bufferLogs: true,
        instrument: ObserveInstrument,
    });

    app.useLogger(app.get(Logger));

    const origin =
        process.env.CORS_ORIGINS ??
        'http://localhost:3001,http://localhost:3002';
    app.enableCors({
        origin: origin
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean),
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
        credentials: true,
    });

    app.use(cookieParser());

    await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
