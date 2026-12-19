'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { CalendarCheck } from 'lucide-react';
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

type BookAppointmentButtonProps = {
    slotId: number;
    counselorId: number;
    whenLabel: string;
};

function BookAppointmentButton({ slotId, counselorId, whenLabel }: BookAppointmentButtonProps) {
    const t = useTranslations('counselorsPage.details');
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [open, setOpen] = useState(false);

    const bookMutation = useMutation(
        trpc.appointments.book.mutationOptions({
            onError: (error) => {
                toast.error(getClientErrorMessage(error, t('bookFailed')));
            },
        }),
    );

    const bookAppointment = () => {
        bookMutation.mutate(
            { slotId },
            {
                onSuccess: async () => {
                    setOpen(false);
                    await Promise.all([
                        queryClient.invalidateQueries(
                            trpc.slots.listByCounselor.queryFilter({ counselorId }),
                        ),
                        queryClient.invalidateQueries(trpc.appointments.mine.queryFilter()),
                        queryClient.invalidateQueries(trpc.counselors.list.queryFilter()),
                        queryClient.invalidateQueries(trpc.matching.suggestions.queryFilter()),
                    ]);
                    toast.success(t('bookSuccess'));
                },
            },
        );
    };

    return (
        <>
            <Button
                type="button"
                size="sm"
                className="bg-primary hover:bg-primary/90 text-white"
                disabled={bookMutation.isPending}
                onClick={() => setOpen(true)}
            >
                <CalendarCheck className="size-4" aria-hidden />
                {t('bookSlotCta')}
            </Button>

            <Dialog
                open={open}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen && !bookMutation.isPending) {
                        setOpen(false);
                    }
                }}
            >
                <DialogContent showCloseButton={!bookMutation.isPending}>
                    <DialogHeader>
                        <DialogTitle>{t('bookDialogTitle')}</DialogTitle>
                        <DialogDescription>
                            {t('bookDialogDescription', { when: whenLabel })}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose
                            render={<Button variant="ghost" />}
                            disabled={bookMutation.isPending}
                        >
                            {t('bookDialogCancel')}
                        </DialogClose>
                        <Button disabled={bookMutation.isPending} onClick={bookAppointment}>
                            {bookMutation.isPending ? t('booking') : t('bookDialogConfirm')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export { BookAppointmentButton };
