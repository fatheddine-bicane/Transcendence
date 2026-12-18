import { ValidationPipe } from '@nestjs/common';

export const StrictValidationPipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
});

/** Same whitelist rules, and `@Transform` (trim) runs before validators. */
export const TransformValidationPipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
});
