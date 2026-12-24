import { getTranslations } from 'next-intl/server';
import { ProfileTabs } from '@/components/Profile/ProfileTabs';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function ProfilePage() {
    const [t, profile] = await Promise.all([
        getTranslations('profilePage'),
        getQueryClient().query(trpc.auth.profile.queryOptions()),
    ]);

    const catalog = profile?.counselor
        ? await getQueryClient().query(trpc.catalog.languages.queryOptions())
        : null;
    return (
        <HydrateClient>
            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
                    <p className="text-muted-foreground text-sm">{t('description')}</p>
                </div>
                <ProfileTabs profile={profile} languages={catalog?.languages ?? []} />
            </div>
        </HydrateClient>
    );
}

export default ProfilePage;
