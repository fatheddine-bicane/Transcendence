import { ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { AppointmentSessionView } from '@/components/Appointments/AppointmentSessionView';
import { Link } from '@/i18n/navigation';
import { getAccessTokenUserId, getValidAccessToken, isPatientAccessToken } from '@/lib/api/auth';
import { env } from '@/lib/env';
import { routes } from '@/lib/routes';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';

async function AppointmentPage({
    params,
    searchParams,
}: PageProps<'/[locale]/dashboard/appointments/[id]'>) {
    const [{ id }, { meetLink }, t, accessToken] = await Promise.all([
        params,
        searchParams,
        getTranslations('appointmentPage'),
        getValidAccessToken(),
    ]);
    const viewer =
        accessToken != null && isPatientAccessToken(accessToken) ? 'patient' : 'counselor';

    const appointmentId = Number(id);
    const queryClient = getQueryClient();
    const appointments =
        Number.isInteger(appointmentId) && appointmentId > 0
            ? await queryClient.query(trpc.appointments.mine.queryOptions())
            : [];
    const appointment = appointments.find((item) => item.id === appointmentId);

    if (!appointment) {
        return (
            <div className="space-y-4">
                <Link
                    href={routes.dashboard}
                    className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1.5 text-sm font-medium transition-colors"
                >
                    <ArrowLeft className="size-4" />
                    {t('backToDashboard')}
                </Link>
                <Card className="max-w-lg">
                    <CardHeader>
                        <CardTitle>{t('notFoundTitle')}</CardTitle>
                        <CardDescription>{t('notFoundDescription')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Link
                            href={routes.dashboard}
                            className="text-primary text-sm font-medium underline-offset-4 hover:underline"
                        >
                            {t('backToDashboard')}
                        </Link>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const initialMeetLink = typeof meetLink === 'string' ? meetLink : undefined;
    const currentUserId = accessToken ? getAccessTokenUserId(accessToken) : null;

    return (
        <HydrateClient>
            <AppointmentSessionView
                appointment={appointment}
                viewer={viewer}
                currentUserId={currentUserId}
                socketUrl={env.PUBLIC_API_URL ?? env.API_URL}
                socketToken={accessToken}
                initialMeetLink={initialMeetLink}
            />
        </HydrateClient>
    );
}

export default AppointmentPage;
