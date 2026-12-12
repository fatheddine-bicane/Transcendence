'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/components/ui/field';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import {
    isInviteAssignableRole,
    updateUserSchema,
    type UpdateUserPayload,
} from '@/validation/user';

type UserFormProps = {
    userId: number;
    canUpdate: boolean;
    canChangeRole: boolean;
    initialValues: UpdateUserPayload;
};

function UserForm({ userId, canUpdate, canChangeRole, initialValues }: UserFormProps) {
    const router = useRouter();
    const trpc = useTRPC();
    const updateMutation = useMutation(trpc.users.update.mutationOptions());
    const { data: roleOptions = [] } = useQuery(
        trpc.roles.list.queryOptions(
            { page: 1, pageSize: 50 },
            {
                enabled: canChangeRole,
                select: (data) =>
                    data.roles.filter(
                        (role) =>
                            isInviteAssignableRole(role.name) || role.id === initialValues.roleId,
                    ),
            },
        ),
    );

    const form = useAppForm({
        defaultValues: initialValues,
        validators: {
            onSubmit: updateUserSchema,
            onSubmitAsync: async ({ value }) => {
                if (!canUpdate) {
                    return { form: 'You do not have permission to update users.' };
                }

                try {
                    const body: UpdateUserPayload = {
                        firstName: value.firstName,
                        lastName: value.lastName,
                        email: value.email,
                    };
                    if (canChangeRole && value.roleId != null) {
                        body.roleId = value.roleId;
                    }
                    await updateMutation.mutateAsync({ ...body, id: userId });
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
                    {(field) => (
                        <field.TextField
                            id="user-first-name"
                            label="First name"
                            disabled={!canUpdate}
                        />
                    )}
                </form.AppField>

                <form.AppField name="lastName">
                    {(field) => (
                        <field.TextField
                            id="user-last-name"
                            label="Last name"
                            disabled={!canUpdate}
                        />
                    )}
                </form.AppField>

                <form.AppField name="email">
                    {(field) => (
                        <field.TextField
                            id="user-email"
                            label="Work email"
                            type="email"
                            autoComplete="email"
                            disabled={!canUpdate}
                        />
                    )}
                </form.AppField>

                {canChangeRole && (
                    <form.AppField name="roleId">
                        {(field) => {
                            const isInvalid =
                                field.state.meta.isTouched && !field.state.meta.isValid;
                            return (
                                <Field data-invalid={isInvalid || undefined}>
                                    <FieldLabel htmlFor="user-role">Role</FieldLabel>
                                    <select
                                        id="user-role"
                                        name={field.name}
                                        value={field.state.value ?? ''}
                                        onBlur={field.handleBlur}
                                        onChange={(event) =>
                                            field.handleChange(
                                                Number(event.target.value) || undefined,
                                            )
                                        }
                                        disabled={!canUpdate}
                                        aria-invalid={isInvalid}
                                        className="border-input bg-accent text-input focus-visible:ring-primary-light/30 aria-invalid:ring-destructive/20 h-12 w-full rounded-xl border px-4 text-base outline-none focus-visible:ring-3 disabled:opacity-50 aria-invalid:ring-3"
                                    >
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
                )}

                {canUpdate && (
                    <form.SubmitButton submittingLabel="Saving…">Save changes</form.SubmitButton>
                )}
            </FieldGroup>
        </AppForm>
    );
}

export { UserForm };
