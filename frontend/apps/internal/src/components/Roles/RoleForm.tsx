'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { Checkbox } from '@repo/ui/components/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@repo/ui/components/ui/field';
import { PermissionCatalogSkeleton } from '@/components/Roles/RoleDetailsSkeleton';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import {
    createRoleDefaultValues,
    createRoleSchema,
    type PermissionGroup,
    type RoleFormPayload,
} from '@/validation/role';

type RoleFormProps = {
    mode: 'create' | 'edit';
    roleId?: number;
    readOnly?: boolean;
    initialValues?: RoleFormPayload;
};

function toggleGroupKeys(selected: string[], groupKeys: string[], selectAll: boolean) {
    if (selectAll) {
        return [...new Set([...selected, ...groupKeys])];
    }
    const remove = new Set(groupKeys);
    return selected.filter((key) => !remove.has(key));
}

function RoleForm({
    mode,
    roleId,
    readOnly = false,
    initialValues = createRoleDefaultValues,
}: RoleFormProps) {
    const router = useRouter();
    const trpc = useTRPC();
    const createMutation = useMutation(trpc.roles.create.mutationOptions());
    const updateMutation = useMutation(trpc.roles.update.mutationOptions());

    const form = useAppForm({
        defaultValues: initialValues,
        validators: {
            onSubmit: createRoleSchema,
            onSubmitAsync: async ({ value }) => {
                if (readOnly) {
                    return { form: 'System roles cannot be edited.' };
                }

                try {
                    if (mode === 'create') {
                        await createMutation.mutateAsync(value);
                    } else if (roleId != null) {
                        await updateMutation.mutateAsync({ ...value, id: roleId });
                    }
                    return null;
                } catch (error) {
                    return { form: getClientErrorMessage(error) };
                }
            },
        },
        onSubmit: async () => {
            router.push(routes.roles);
            router.refresh();
        },
    });

    return (
        <AppForm form={form}>
            <FieldGroup className="w-full max-w-6xl gap-4">
                <form.FormSubmitError />

                <form.AppField name="name">
                    {(field) => (
                        <field.TextField
                            id="role-name"
                            label="Name"
                            autoComplete="off"
                            placeholder="ops-lead"
                            disabled={readOnly}
                        />
                    )}
                </form.AppField>

                <form.AppField name="description">
                    {(field) => (
                        <field.TextField
                            id="role-description"
                            label="Description"
                            autoComplete="off"
                            placeholder="Optional short description"
                            disabled={readOnly}
                        />
                    )}
                </form.AppField>

                <form.AppField name="permissionKeys">
                    {(field) => (
                        <PermissionGroupsField
                            selectedKeys={field.state.value}
                            readOnly={readOnly}
                            onChange={field.handleChange}
                            onBlur={field.handleBlur}
                        />
                    )}
                </form.AppField>

                {!readOnly ? (
                    <div className="border-border mt-2 flex flex-wrap items-center gap-3 border-t pt-5">
                        <form.SubmitButton
                            size="lg"
                            className="h-11 px-6"
                            submittingLabel={mode === 'create' ? 'Creating…' : 'Saving…'}
                        >
                            {mode === 'create' ? 'Create Role' : 'Save Changes'}
                        </form.SubmitButton>
                    </div>
                ) : null}
            </FieldGroup>
        </AppForm>
    );
}

type PermissionGroupsFieldProps = {
    selectedKeys: string[];
    readOnly: boolean;
    onChange: (keys: string[]) => void;
    onBlur: () => void;
};

function PermissionGroupsField({
    selectedKeys,
    readOnly,
    onChange,
    onBlur,
}: PermissionGroupsFieldProps) {
    const trpc = useTRPC();
    const catalogQuery = useQuery(trpc.permissions.groups.queryOptions());

    return (
        <div className="space-y-4">
            <p className="font-jakarta text-sm font-semibold">Permissions</p>
            {catalogQuery.isPending && <PermissionCatalogSkeleton />}
            {catalogQuery.isError && (
                <p className="text-destructive text-sm">
                    {getClientErrorMessage(
                        catalogQuery.error,
                        'Unable to load permission catalog.',
                    )}
                </p>
            )}
            {catalogQuery.data && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {catalogQuery.data.groups.map((group) => (
                        <PermissionGroupField
                            key={group.id}
                            group={group}
                            selectedKeys={selectedKeys}
                            readOnly={readOnly}
                            onChange={onChange}
                            onBlur={onBlur}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

type PermissionGroupFieldProps = PermissionGroupsFieldProps & {
    group: PermissionGroup;
};

function PermissionGroupField({
    group,
    selectedKeys,
    readOnly,
    onChange,
    onBlur,
}: PermissionGroupFieldProps) {
    const groupKeys = group.permissions.map((permission) => permission.key);
    const selectedInGroup = groupKeys.filter((key) => selectedKeys.includes(key)).length;
    const allSelected = groupKeys.length > 0 && selectedInGroup === groupKeys.length;
    const someSelected = selectedInGroup > 0 && !allSelected;
    const groupSelectId = `group-select-${group.id}`;

    return (
        <fieldset className="border-border min-w-0 space-y-2 rounded-xl border p-4">
            <legend className="px-1 text-sm font-medium">{group.label}</legend>
            <Field orientation="horizontal" className="min-w-0 items-center">
                <Checkbox
                    id={groupSelectId}
                    checked={allSelected}
                    indeterminate={someSelected}
                    disabled={readOnly}
                    onCheckedChange={(next) => {
                        onChange(toggleGroupKeys(selectedKeys, groupKeys, next === true));
                        onBlur();
                    }}
                    onBlur={onBlur}
                />
                <FieldLabel
                    htmlFor={groupSelectId}
                    className="min-w-0 cursor-pointer items-center leading-none"
                >
                    <span className="text-sm font-medium">Select all</span>
                </FieldLabel>
            </Field>
            {group.permissions.map((permission) => {
                const checked = selectedKeys.includes(permission.key);
                const inputId = `perm-${permission.key}`;

                return (
                    <Field
                        key={permission.id}
                        orientation="horizontal"
                        className="min-w-0 items-center"
                    >
                        <Checkbox
                            id={inputId}
                            checked={checked}
                            disabled={readOnly}
                            onCheckedChange={(next) => {
                                const on = next === true;
                                const nextKeys = on
                                    ? [...selectedKeys, permission.key]
                                    : selectedKeys.filter((value) => value !== permission.key);
                                onChange(nextKeys);
                            }}
                            onBlur={onBlur}
                        />
                        <FieldLabel
                            htmlFor={inputId}
                            className="min-w-0 cursor-pointer items-center leading-none"
                        >
                            <span className="text-sm font-medium wrap-break-word">
                                {permission.key}
                            </span>
                            {permission.description ? (
                                <span className="text-muted-foreground text-sm font-normal wrap-break-word">
                                    {permission.description}
                                </span>
                            ) : null}
                        </FieldLabel>
                    </Field>
                );
            })}
        </fieldset>
    );
}

export { RoleForm };
