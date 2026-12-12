'use client';

import { useMutation } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import { toast } from '@repo/ui/components/ui/toast';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';

type ResendInviteButtonProps = {
    user: {
        id: number;
        email: string;
    };
};

function ResendInviteButton({ user }: ResendInviteButtonProps) {
    const trpc = useTRPC();

    const resendMutation = useMutation(
        trpc.users.resendInvite.mutationOptions({
            onError: (error) => {
                toast.error(getClientErrorMessage(error, 'Failed to resend invite.'));
            },
            onSuccess: () => {
                toast.success(`Invite resent to ${user.email}.`);
            },
        }),
    );

    return (
        <Button
            variant="outline"
            size="sm"
            className="h-9 gap-2"
            disabled={resendMutation.isPending}
            onClick={() => resendMutation.mutate({ id: user.id })}
        >
            <Mail className="size-3.5" aria-hidden />
            {resendMutation.isPending ? 'Sending…' : 'Resend invite'}
        </Button>
    );
}

export { ResendInviteButton };
