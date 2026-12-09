import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ProblemJsonModule } from '../problem-json/problem-json.module.js';
import { GlobalExceptionFilter } from './global-exception.filter.js';

@Global()
@Module({
    imports: [ProblemJsonModule],
    providers: [{ provide: APP_FILTER, useClass: GlobalExceptionFilter }],
})
export class GlobalExceptionFilterModule {}
