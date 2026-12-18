import type { ReactNode } from 'react';
import { requirePatientAccess } from '@/lib/api/auth';

async function PreferencesLayout({ children }: { children: ReactNode }) {
    await requirePatientAccess();
    return children;
}

export default PreferencesLayout;
