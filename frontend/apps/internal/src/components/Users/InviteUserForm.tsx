'use client';

import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/components/ui/field';
import { toast } from '@repo/ui/components/ui/toast';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import {
    inviteUserDefaultValues,
    inviteUserSchema,
    isInviteAssignableRole,
} from '@/validation/user';

type InviteUserFormProps = {
    onSuccess?: () => void;
};

function InviteUserForm({ onSuccess }: InviteUserFormProps) {
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const inviteMutation = useMutation(trpc.users.invite.mutationOptions());
    const { data: roleOptions } = useSuspenseQuery(
        trpc.roles.listAll.queryOptions(undefined, {
            select: (data) => data.roles.filter((role) => isInviteAssignableRole(role.name)),
        }),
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
        onSubmit: async ({ formApi }) => {
            await queryClient.invalidateQueries(trpc.users.list.queryFilter());
            formApi.reset();
            onSuccess?.();
        },
    });

    return (
        <AppForm form={form}>
            <FieldGroup className="w-full gap-4">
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
                                <FilterSelect
                                    id="invite-role"
                                    label="Role"
                                    value={field.state.value ? String(field.state.value) : ''}
                                    startIcon={null}
                                    className="sm:w-full"
                                    triggerClassName="bg-accent text-input focus-visible:ring-primary-light/30 data-[size=default]:h-auto h-auto border-0 px-4 py-4 text-base font-normal"
                                    contentClassName="bg-accent"
                                    options={[
                                        { value: '', label: 'Select a role' },
                                        ...roleOptions.map((role) => ({
                                            value: String(role.id),
                                            label: role.name,
                                        })),
                                    ]}
                                    onValueChange={(value) => {
                                        field.handleChange(Number(value) || 0);
                                        field.handleBlur();
                                    }}
                                />
                                {isInvalid && <FieldError errors={field.state.meta.errors} />}
                            </Field>
                        );
                    }}
                </form.AppField>

                <form.SubmitButton
                    size="lg"
                    className="h-11 px-6"
                    submittingLabel="Sending invite…"
                >
                    Send invite
                </form.SubmitButton>
            </FieldGroup>
        </AppForm>
    );
}

export { InviteUserForm };
