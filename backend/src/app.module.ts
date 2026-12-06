import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';
import { AuthenticationGuard } from './auth/guards/authentication.guard.js';
import { AuthorizationGuard } from './auth/guards/authorization.guard.js';
import { ScheduleModule } from '@nestjs/schedule';
import { RefreshTokenSchedule } from './auth/tasks/refresh-tokens.schedule.js';
import { AppointmentsModule } from './appointments/appointments.module.js';
import { SlotsModule } from './slots/slots.module.js';
import { CleanCanceledSchedule } from './common/tasks/clean-canceled.schedule.js';
import { DocuemntsModule } from './docuemnts/docuemnts.module.js';
import { S3Module } from './s3/s3.module.js';
import { ConfigModule } from '@nestjs/config';
import { LoggingModule } from './logging/logging.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
    imports: [
        // Structured JSON logging (ELK-ready): global request-id
        // middleware, exception filter, and the pino logger. The pino
        // logger becomes Nest's logger in main.ts.
        LoggingModule,

        // Distributed tracing, auto-correlated logs, request/job metrics, error
        // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com
        // ObserveModule.forRoot({
        //     appKey: 'YOUR_APP_KEY',
        //     appSecret: 'YOUR_APP_SECRET',
        //     serviceId: 'backend',
        // }),

        // INFO: module to access envirement variables safely
        ConfigModule.forRoot({ isGlobal: true }),

        // INFO: imported as global for the guard usage to avoid imports in every module that uses the guard
        JwtModule.register({
            global: true,
            secret: process.env.JWT_SECRET_KEY,
            signOptions: { expiresIn: '15m' },
        }),

        // INFO: cron module for task scheduling
        ScheduleModule.forRoot(),

        PrismaModule,
        AuthModule,
        UsersModule,
        AppointmentsModule,
        SlotsModule,
        DocuemntsModule,
        S3Module,
    ],
    providers: [
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: APP_GUARD, useClass: AuthorizationGuard },

        RefreshTokenSchedule,
        CleanCanceledSchedule,
    ],
})
export class AppModule {}
