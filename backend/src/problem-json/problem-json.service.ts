import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { SupportedLanguage } from '../auth/dto/auth.dto.js';
import {
    ERROR_MESSAGES,
    isLocalizedMessage,
} from '../common/constants/error-messages.js';
import type {
    ProblemDetails,
    ResolvedExceptionInfo,
    SendProblemResponseParams,
} from './interfaces/problem-json.interface.js';

const PROBLEM_JSON_CONTENT_TYPE = 'application/problem+json';
const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

function formatHttpStatusTitle(status: number): string {
    const enumName = HttpStatus[status];
    if (typeof enumName !== 'string') {
        return 'Error';
    }

    return enumName
        .toLowerCase()
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Injectable service for resolving RFC 9457 `application/problem+json`
 * metadata from exceptions and writing problem responses.
 */
@Injectable()
export class ProblemJsonService {
    resolveException(
        exception: unknown,
        lang: SupportedLanguage = DEFAULT_LANGUAGE,
    ): ResolvedExceptionInfo {
        if (!(exception instanceof HttpException)) {
            const status = HttpStatus.INTERNAL_SERVER_ERROR;
            return {
                isHttpException: false,
                status,
                title: formatHttpStatusTitle(status),
                detail: ERROR_MESSAGES.SERVER.INTERNAL_ERROR[lang],
            };
        }

        const status = exception.getStatus();
        const rawResponse = exception.getResponse();

        if (isLocalizedMessage(rawResponse)) {
            return {
                isHttpException: true,
                status,
                title: formatHttpStatusTitle(status),
                detail: rawResponse[lang],
            };
        }

        if (typeof rawResponse === 'string') {
            return {
                isHttpException: true,
                status,
                title: formatHttpStatusTitle(status),
                detail: rawResponse,
            };
        }

        const responseObj =
            rawResponse && typeof rawResponse === 'object'
                ? (rawResponse as Record<string, unknown>)
                : {};
        const title =
            typeof responseObj.error === 'string'
                ? responseObj.error
                : formatHttpStatusTitle(status);
        const rawMessage = responseObj.message;

        if (Array.isArray(rawMessage)) {
            const errors = rawMessage.filter(
                (item): item is string => typeof item === 'string',
            );
            return {
                isHttpException: true,
                status,
                title,
                detail: errors[0] ?? exception.message,
                ...(errors.length > 0 && { errors }),
            };
        }

        return {
            isHttpException: true,
            status,
            title,
            detail:
                typeof rawMessage === 'string' ? rawMessage : exception.message,
        };
    }

    sendProblemResponse({
        res,
        title,
        status,
        detail,
        instance,
        reason = null,
        errors,
    }: SendProblemResponseParams): void {
        if (res.headersSent) return;

        const problem: ProblemDetails = {
            type: 'about:blank',
            title,
            status,
            detail,
            instance,
            reason,
            ...(errors && errors.length > 0 && { errors }),
        };

        res.status(status)
            .setHeader('Content-Type', PROBLEM_JSON_CONTENT_TYPE)
            .json(problem);
    }
}
