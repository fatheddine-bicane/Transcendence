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

type DeleteUserButtonProps = {
    user: {
        id: number;
        name: string;
    };
};

function DeleteUserButton({ user }: DeleteUserButtonProps) {
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [open, setOpen] = useState(false);

    const deleteMutation = useMutation(
        trpc.users.delete.mutationOptions({
            onError: (error) => {
                toast.error(getClientErrorMessage(error, 'Failed to delete user.'));
            },
        }),
    );

    const deleteUser = () => {
        deleteMutation.mutate(
            { id: user.id },
            {
                onSuccess: async () => {
                    setOpen(false);
                    await queryClient.invalidateQueries(trpc.users.list.queryFilter());
                    toast.success(`Deleted user “${user.name}”.`);
                },
            },
        );
    };

    return (
        <>
            <Button
                variant="destructive"
                size="sm"
                className="h-9 gap-2"
                disabled={deleteMutation.isPending}
                onClick={() => setOpen(true)}
            >
                <Trash2 className="size-3.5" aria-hidden />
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
                        <DialogTitle>Delete user</DialogTitle>
                        <DialogDescription>
                            Delete user “{user.name}”? This permanently removes their account and
                            cannot be undone.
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
                            onClick={deleteUser}
                        >
                            {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export { DeleteUserButton };
