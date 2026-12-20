import { requirePatientAccess } from '@/lib/api/auth';

async function CounselorsLayout({ children }: LayoutProps<'/[locale]/dashboard/counselors'>) {
    await requirePatientAccess();
    return children;
}

export default CounselorsLayout;
