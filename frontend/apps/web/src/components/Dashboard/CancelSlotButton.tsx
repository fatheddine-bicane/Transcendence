'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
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
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import { useTRPC } from '@/trpc/client';

type CancelSlotButtonProps = {
    slotId: number;
    whenLabel: string;
    variant?: 'outline' | 'ghost' | 'destructive';
    size?: 'default' | 'sm';
    iconOnly?: boolean;
};

function CancelSlotButton({
    slotId,
    whenLabel,
    variant = 'outline',
    size = 'sm',
    iconOnly = false,
}: CancelSlotButtonProps) {
    const t = useTranslations('availabilityPage');
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [open, setOpen] = useState(false);

    const deleteMutation = useMutation(
        trpc.slots.delete.mutationOptions({
            onError: (error) => {
                toast.error(getClientErrorMessage(error, t('errors.deleteFailed')));
            },
        }),
    );

    const cancelSlot = () => {
        deleteMutation.mutate(
            { slotId },
            {
                onSuccess: async () => {
                    setOpen(false);
                    await queryClient.invalidateQueries(trpc.slots.mine.queryFilter());
                    toast.success(t('deleteSuccess'));
                },
            },
        );
    };

    return (
        <>
            <Button
                type="button"
                variant={variant}
                size={size}
                className={iconOnly ? 'shrink-0' : undefined}
                disabled={deleteMutation.isPending}
                onClick={() => setOpen(true)}
                aria-label={iconOnly ? t('cancelCta') : undefined}
            >
                <Trash2 className="size-4" aria-hidden />
                {!iconOnly && t('cancelCta')}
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
                        <DialogTitle>{t('deleteDialogTitle')}</DialogTitle>
                        <DialogDescription>
                            {t('deleteDialogDescription', { when: whenLabel })}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose
                            render={<Button variant="ghost" />}
                            disabled={deleteMutation.isPending}
                        >
                            {t('deleteDialogKeep')}
                        </DialogClose>
                        <Button
                            variant="destructive"
                            disabled={deleteMutation.isPending}
                            onClick={cancelSlot}
                        >
                            {deleteMutation.isPending
                                ? t('deleteDialogConfirming')
                                : t('deleteDialogConfirm')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export { CancelSlotButton };
