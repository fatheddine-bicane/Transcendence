import type { Response } from 'express';
import type { UnauthorizedReason } from '../../common/constants/unauthorized-reason.js';

export interface ResolvedExceptionInfo {
    isHttpException: boolean;
    status: number;
    title: string;
    detail: string;
    errors?: string[];
}

export interface ProblemDetails {
    type: string;
    title: string;
    status: number;
    detail: string;
    instance: string;
    reason: UnauthorizedReason | null;
    errors?: string[];
}

export interface SendProblemResponseParams {
    res: Response;
    title: string;
    status: number;
    detail: string;
    instance: string;
    reason?: UnauthorizedReason | null;
    errors?: string[];
}
