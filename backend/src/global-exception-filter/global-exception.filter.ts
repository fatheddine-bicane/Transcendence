import {
    ArgumentsHost,
    Catch,
    ExceptionFilter,
    Injectable,
    Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { RequestUserObject } from '../auth/dto/auth.dto.js';
import {
    buildExceptionLogFields,
    logException,
} from '../common/logger/logger.config.js';
import { ProblemJsonService } from '../problem-json/problem-json.service.js';

@Catch()
@Injectable()
export class GlobalExceptionFilter implements ExceptionFilter {
    private readonly logger = new Logger(GlobalExceptionFilter.name);

    constructor(private readonly problemJsonService: ProblemJsonService) {}

    catch(exception: unknown, host: ArgumentsHost): void {
        const ctx = host.switchToHttp();
        const req = ctx.getRequest<Request & RequestUserObject>();
        const res = ctx.getResponse<Response>();

        const { isHttpException, status, title, detail, errors } =
            this.problemJsonService.resolveException(exception, req.user?.lang);

        const logMessage =
            !isHttpException && exception instanceof Error
                ? exception.message
                : detail;

        const fields = buildExceptionLogFields({
            exception,
            isHttpException,
            status,
            req,
        });

        logException({
            logger: this.logger,
            exception,
            status,
            message: logMessage,
            fields,
        });

        this.problemJsonService.sendProblemResponse({
            res,
            title,
            status,
            detail,
            errors,
            instance: req.path ?? req.url?.split('?')[0] ?? '',
        });
    }
}
