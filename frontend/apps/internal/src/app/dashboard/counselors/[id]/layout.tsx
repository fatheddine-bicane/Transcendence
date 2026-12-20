import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@repo/ui/components/ui/button';
import { routes } from '@/lib/routes';

function CounselorReviewLayout({ children }: LayoutProps<'/dashboard/counselors/[id]'>) {
    return (
        <div className="space-y-4">
            <Button
                variant="ghost"
                className="text-neutral hover:bg-muted hover:text-neutral"
                nativeButton={false}
                render={<Link href={routes.counselors} />}
            >
                <ArrowLeft className="size-4" aria-hidden />
                Back to Counselor Reviews
            </Button>
            {children}
        </div>
    );
}

export default CounselorReviewLayout;
