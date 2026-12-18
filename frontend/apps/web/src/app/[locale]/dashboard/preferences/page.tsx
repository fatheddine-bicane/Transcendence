import { PreferencesForm } from '@/components/Preferences/PreferencesForm';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function PreferencesPage() {
    const queryClient = getQueryClient();

    await Promise.all([
        queryClient.query(trpc.patients.preferences.queryOptions()),
        queryClient.query(trpc.catalog.specialties.queryOptions()),
        queryClient.query(trpc.catalog.languages.queryOptions()),
    ]);

    return (
        <HydrateClient>
            <PreferencesForm />
        </HydrateClient>
    );
}

export default PreferencesPage;
