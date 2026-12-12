import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@repo/ui/components/ui/button';
import { routes } from '@/lib/routes';

function UserDetailsLayout({ children }: LayoutProps<'/dashboard/users/[id]'>) {
    return (
        <div className="space-y-4">
            <Button
                variant="ghost"
                className="text-neutral hover:bg-muted hover:text-neutral"
                nativeButton={false}
                render={<Link href={routes.users} />}
            >
                <ArrowLeft className="size-4" aria-hidden />
                Back to Users
            </Button>
            {children}
        </div>
    );
}

export default UserDetailsLayout;
