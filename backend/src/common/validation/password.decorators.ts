import { applyDecorators } from '@nestjs/common';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export const PASSWORD_PATTERN =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).+$/;

export const PASSWORD_MESSAGE =
    'Your password must include an uppercase letter and a lowercase letter, and a numeric value and special character.';

function IsStrongPassword() {
    return applyDecorators(
        IsString(),
        MinLength(8),
        MaxLength(128),
        Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE }),
    );
}

export { IsStrongPassword };
