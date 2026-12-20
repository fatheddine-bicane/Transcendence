import type { ReactNode } from 'react';
import { requireCounselorAccess } from '@/lib/api/auth';

async function AvailabilityLayout({ children }: { children: ReactNode }) {
    await requireCounselorAccess();
    return children;
}

export default AvailabilityLayout;
