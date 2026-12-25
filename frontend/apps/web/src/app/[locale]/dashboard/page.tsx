import { CounselorDashboard } from '@/components/Dashboard/CounselorDashboard';
import { PatientDashboard } from '@/components/Dashboard/PatientDashboard';
import { getValidAccessToken, isCounselorAccessToken, isPatientAccessToken } from '@/lib/api/auth';

async function DashboardPage() {
    const accessToken = await getValidAccessToken();
    if (!accessToken) {
        return null;
    }

    if (isPatientAccessToken(accessToken)) {
        return <PatientDashboard />;
    }

    if (isCounselorAccessToken(accessToken)) {
        return <CounselorDashboard />;
    }

    return null;
}

export default DashboardPage;
