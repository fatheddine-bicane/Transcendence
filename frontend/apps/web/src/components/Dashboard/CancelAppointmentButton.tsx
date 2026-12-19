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

type CancelAppointmentButtonProps = {
    appointmentId: number;
    partyLabel: string;
    whenLabel: string;
};

function CancelAppointmentButton({
    appointmentId,
    partyLabel,
    whenLabel,
}: CancelAppointmentButtonProps) {
    const t = useTranslations('dashboardPage.appointments');
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [open, setOpen] = useState(false);

    const cancelMutation = useMutation(
        trpc.appointments.cancel.mutationOptions({
            onError: (error) => {
                toast.error(getClientErrorMessage(error, t('cancelFailed')));
            },
        }),
    );

    const cancelAppointment = () => {
        cancelMutation.mutate(
            { appointmentId },
            {
                onSuccess: async () => {
                    setOpen(false);
                    await queryClient.invalidateQueries(trpc.appointments.mine.queryFilter());
                    toast.success(t('cancelSuccess'));
                },
            },
        );
    };

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={cancelMutation.isPending}
                onClick={() => setOpen(true)}
            >
                <Trash2 className="size-4" aria-hidden />
                {t('cancelCta')}
            </Button>

            <Dialog
                open={open}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen && !cancelMutation.isPending) {
                        setOpen(false);
                    }
                }}
            >
                <DialogContent showCloseButton={!cancelMutation.isPending}>
                    <DialogHeader>
                        <DialogTitle>{t('cancelDialogTitle')}</DialogTitle>
                        <DialogDescription>
                            {t('cancelDialogDescription', {
                                party: partyLabel,
                                when: whenLabel,
                            })}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose
                            render={<Button variant="ghost" />}
                            disabled={cancelMutation.isPending}
                        >
                            {t('cancelDialogKeep')}
                        </DialogClose>
                        <Button
                            variant="destructive"
                            disabled={cancelMutation.isPending}
                            onClick={cancelAppointment}
                        >
                            {cancelMutation.isPending ? t('canceling') : t('cancelDialogConfirm')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export { CancelAppointmentButton };
