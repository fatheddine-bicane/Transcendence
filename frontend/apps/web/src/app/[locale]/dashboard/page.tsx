import { CounselorDashboard } from '@/components/Dashboard/CounselorDashboard';
import { PatientDashboard } from '@/components/Dashboard/PatientDashboard';
import { getValidAccessToken, isPatientAccessToken } from '@/lib/api/auth';

async function DashboardPage() {
    const accessToken = await getValidAccessToken();
    const isPatient = accessToken != null && isPatientAccessToken(accessToken);

    if (isPatient) {
        return <PatientDashboard />;
    }

    return <CounselorDashboard />;
}

export default DashboardPage;
