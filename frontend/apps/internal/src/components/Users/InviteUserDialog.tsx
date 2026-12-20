'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@repo/ui/components/ui/dialog';
import { InviteUserForm } from '@/components/Users/InviteUserForm';

function InviteUserDialog() {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button size="lg" className="h-11 px-5" />}>
                <Plus />
                Invite user
            </DialogTrigger>
            <DialogContent className="border-sidebar-border bg-white sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Invite internal user</DialogTitle>
                    <DialogDescription>
                        Send a one-time invitation email with a temporary password.
                    </DialogDescription>
                </DialogHeader>
                <InviteUserForm onSuccess={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    );
}

export { InviteUserDialog };
