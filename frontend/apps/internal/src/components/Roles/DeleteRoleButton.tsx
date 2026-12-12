'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@repo/ui/components/ui/dialog';
import { toast } from '@repo/ui/components/ui/toast';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';

type DeleteRoleButtonProps = {
    role: {
        id: number;
        name: string;
    };
};

function DeleteRoleButton({ role }: DeleteRoleButtonProps) {
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [open, setOpen] = useState(false);

    const deleteMutation = useMutation(
        trpc.roles.delete.mutationOptions({
            onError: (error) => {
                toast.error(getClientErrorMessage(error, 'Failed to delete role.'));
            },
        }),
    );

    const deleteRole = () => {
        deleteMutation.mutate(
            { id: role.id },
            {
                onSuccess: async () => {
                    setOpen(false);
                    await queryClient.invalidateQueries(trpc.roles.list.queryFilter());
                    toast.success(`Deleted role “${role.name}”.`);
                },
            },
        );
    };

    return (
        <>
            <Button
                variant="destructive"
                className="h-10 gap-2 px-4 py-2"
                disabled={deleteMutation.isPending}
                onClick={() => setOpen(true)}
            >
                <Trash2 className="size-4" aria-hidden />
                Delete
            </Button>

            <Dialog
                open={open}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen && !deleteMutation.isPending) {
                        setOpen(false);
                    }
                }}
            >
                <DialogContent showCloseButton={!deleteMutation.isPending}>
                    <DialogHeader>
                        <DialogTitle>Delete role</DialogTitle>
                        <DialogDescription>
                            Delete role “{role.name}”? This cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose
                            render={<Button variant="ghost" />}
                            disabled={deleteMutation.isPending}
                        >
                            Cancel
                        </DialogClose>
                        <Button
                            variant="destructive"
                            disabled={deleteMutation.isPending}
                            onClick={deleteRole}
                        >
                            {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export { DeleteRoleButton };
