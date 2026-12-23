'use client';

import { useMutation } from '@tanstack/react-query';
import { Video } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@repo/ui/components/ui/button';
import { toast } from '@repo/ui/components/ui/toast';
import { useRouter } from '@/i18n/navigation';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';

type JoinAppointmentButtonProps = {
    appointmentId: number;
};

function JoinAppointmentButton({ appointmentId }: JoinAppointmentButtonProps) {
    const t = useTranslations('dashboardPage.appointments');
    const router = useRouter();
    const trpc = useTRPC();

    const joinMutation = useMutation(
        trpc.appointments.join.mutationOptions({
            onSuccess: (data) => {
                const target = `${routes.appointment(appointmentId)}?meetLink=${encodeURIComponent(data.meetLink)}`;
                router.push(target);
            },
            onError: (error) => {
                toast.error(getClientErrorMessage(error, t('joinFailed')));
            },
        }),
    );

    return (
        <Button
            type="button"
            size="sm"
            disabled={joinMutation.isPending}
            onClick={() => joinMutation.mutate({ appointmentId })}
            className="gap-1.5"
        >
            <Video className="size-4" />
            {joinMutation.isPending ? t('joining') : t('joinCta')}
        </Button>
    );
}

export { JoinAppointmentButton };
