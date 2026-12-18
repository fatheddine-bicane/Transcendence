import type { Response } from 'express';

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
    errors?: string[];
}

export interface SendProblemResponseParams {
    res: Response;
    title: string;
    status: number;
    detail: string;
    instance: string;
    errors?: string[];
}
