import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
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
import { ApprovedModule } from './approved/approved.module.js';
import { CounselorsModule } from './counselors/counselors.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { MatchingModule } from './matching/matching.module.js';
import { PatientsModule } from './patients/patients.module.js';
import { ProfilesModule } from './profiles/profiles.module.js';
import { AppointmentsModule } from './appointments/appointments.module.js';
import { SlotsModule } from './slots/slots.module.js';
import { CleanCanceledSchedule } from './common/tasks/clean-canceled.schedule.js';
import { GlobalExceptionFilterModule } from './global-exception-filter/global-exception-filter.module.js';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware.js';
import { LoggerModule } from 'nestjs-pino';
import { createLoggerParams } from './common/logger/logger.config.js';
import { DocuemntsModule } from './docuemnts/docuemnts.module.js';
import { S3Module } from './s3/s3.module.js';
import { MailModule } from './mail/mail.module.js';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health/health.controller.js';
import { ChatModule } from './chat/chat.module.js';
import { RedisModule } from './redis/redis.module.js';
import { RolesModule } from './roles/roles.module.js';
import { PermissionsModule } from './permissions/permissions.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
    imports: [
        // Distributed tracing, auto-correlated logs, request/job metrics, error
        // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com
        // ObserveModule.forRoot({
        //     appKey: 'YOUR_APP_KEY',
        //     appSecret: 'YOUR_APP_SECRET',
        //     serviceId: 'backend',
        // }),

        // global exception catcher
        GlobalExceptionFilterModule,

        // create logger params for pino
        LoggerModule.forRoot(createLoggerParams()),
        // INFO: module to access envirement variables safely
        ConfigModule.forRoot({ isGlobal: true }),

        RedisModule,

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
        RolesModule,
        PermissionsModule,
        UsersModule,
        ApprovedModule,
        CounselorsModule,
        CatalogModule,
        MatchingModule,
        PatientsModule,
        ProfilesModule,
        AppointmentsModule,
        SlotsModule,
        DocuemntsModule,
        S3Module,
        ChatModule,
        MailModule,
    ],
    controllers: [HealthController],
    providers: [
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: APP_GUARD, useClass: AuthorizationGuard },

        RefreshTokenSchedule,
        CleanCanceledSchedule,
    ],
})
export class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
        consumer.apply(RequestIdMiddleware).forRoutes('*');
    }
}
