import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import type { ValidationTranslator } from './messages';

const MIN_DURATION_MS = 60 * 60 * 1000;

const createSlotInputSchema = z.object({
    startTime: z.string().min(1),
    endTime: z.string().min(1),
});

type CreateSlotPayload = z.infer<typeof createSlotInputSchema>;

function createCreateSlotSchema(v: ValidationTranslator) {
    return z
        .object({
            startTime: z.string().min(1, v('required')),
            endTime: z.string().min(1, v('required')),
        })
        .refine(
            (value) => {
                const start = Date.parse(value.startTime);
                const end = Date.parse(value.endTime);
                return Number.isFinite(start) && Number.isFinite(end) && end > start;
            },
            {
                message: v('endAfterStart'),
                path: ['endTime'],
            },
        )
        .refine(
            (value) => {
                const start = Date.parse(value.startTime);
                const end = Date.parse(value.endTime);
                return (
                    Number.isFinite(start) &&
                    Number.isFinite(end) &&
                    end - start >= MIN_DURATION_MS
                );
            },
            {
                message: v('minDuration'),
                path: ['endTime'],
            },
        ) satisfies z.ZodType<CreateSlotPayload>;
}

function useCreateSlotSchema() {
    const v = useTranslations('validation');
    return useMemo(() => createCreateSlotSchema(v), [v]);
}

export {
    MIN_DURATION_MS,
    createCreateSlotSchema,
    createSlotInputSchema,
    useCreateSlotSchema,
};
export type { CreateSlotPayload };
