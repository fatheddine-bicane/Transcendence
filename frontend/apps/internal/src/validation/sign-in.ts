import { z } from 'zod';

const signInSchema = z.object({
    email: z.string().min(1, 'Email is required').pipe(z.email('Enter a valid email')),
    password: z.string().min(1, 'Password is required').min(8, 'Password must be at least 8 characters'),
});

type SignInPayload = z.infer<typeof signInSchema>;

const signInDefaultValues: SignInPayload = {
    email: '',
    password: '',
};

export { signInDefaultValues, signInSchema };
export type { SignInPayload };
