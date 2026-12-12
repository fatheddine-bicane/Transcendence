'use client';

import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/components/ui/field';
import { toast } from '@repo/ui/components/ui/toast';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import {
    inviteUserDefaultValues,
    inviteUserSchema,
    isInviteAssignableRole,
} from '@/validation/user';

function InviteUserForm() {
    const router = useRouter();
    const trpc = useTRPC();
    const inviteMutation = useMutation(trpc.users.invite.mutationOptions());
    const { data: roleOptions } = useSuspenseQuery(
        trpc.roles.list.queryOptions(
            { page: 1, pageSize: 50 },
            {
                select: (data) => data.roles.filter((role) => isInviteAssignableRole(role.name)),
            },
        ),
    );

    const form = useAppForm({
        defaultValues: inviteUserDefaultValues,
        validators: {
            onSubmit: inviteUserSchema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await inviteMutation.mutateAsync(value);
                    toast.success(`Invite sent to ${value.email}.`);
                    return null;
                } catch (error) {
                    return { form: getClientErrorMessage(error) };
                }
            },
        },
        onSubmit: async () => {
            router.push(routes.users);
            router.refresh();
        },
    });

    return (
        <AppForm form={form}>
            <FieldGroup className="w-full max-w-xl gap-4">
                <form.FormSubmitError />

                <form.AppField name="firstName">
                    {(field) => <field.TextField id="invite-first-name" label="First name" />}
                </form.AppField>

                <form.AppField name="lastName">
                    {(field) => <field.TextField id="invite-last-name" label="Last name" />}
                </form.AppField>

                <form.AppField name="email">
                    {(field) => (
                        <field.TextField
                            id="invite-email"
                            label="Work email"
                            type="email"
                            autoComplete="email"
                        />
                    )}
                </form.AppField>

                <form.AppField name="roleId">
                    {(field) => {
                        const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                        return (
                            <Field data-invalid={isInvalid || undefined}>
                                <FieldLabel htmlFor="invite-role">Role</FieldLabel>
                                <select
                                    id="invite-role"
                                    name={field.name}
                                    value={field.state.value || ''}
                                    onBlur={field.handleBlur}
                                    onChange={(event) =>
                                        field.handleChange(Number(event.target.value) || 0)
                                    }
                                    aria-invalid={isInvalid}
                                    className="border-input bg-accent text-input focus-visible:ring-primary-light/30 aria-invalid:ring-destructive/20 h-12 w-full rounded-xl border px-4 text-base outline-none focus-visible:ring-3 aria-invalid:ring-3"
                                >
                                    <option value="">Select a role</option>
                                    {roleOptions.map((role) => (
                                        <option key={role.id} value={role.id}>
                                            {role.name}
                                        </option>
                                    ))}
                                </select>
                                {isInvalid && <FieldError errors={field.state.meta.errors} />}
                            </Field>
                        );
                    }}
                </form.AppField>

                <form.SubmitButton submittingLabel="Sending invite…">Send invite</form.SubmitButton>
            </FieldGroup>
        </AppForm>
    );
}

export { InviteUserForm };
