import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@repo/ui/components/ui/button';
import { routes } from '@/lib/routes';

function InviteUserLayout({ children }: LayoutProps<'/dashboard/users/invite'>) {
    return (
        <div className="space-y-4">
            <Button
                variant="ghost"
                className="text-neutral hover:bg-muted hover:text-neutral"
                nativeButton={false}
                render={<Link href={routes.users} />}
            >
                <ArrowLeft className="size-4" aria-hidden />
                Cancel
            </Button>
            {children}
        </div>
    );
}

export default InviteUserLayout;
