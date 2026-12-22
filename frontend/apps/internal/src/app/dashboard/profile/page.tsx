import { ProfileTabs } from '@/components/Profile/ProfileTabs';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function ProfilePage() {
    const queryClient = getQueryClient();
    const profile = await queryClient.query(trpc.auth.profile.queryOptions());

    return (
        <HydrateClient>
            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
                    <p className="text-muted-foreground text-sm">
                        Manage your account details and password.
                    </p>
                </div>
                <ProfileTabs profile={profile} />
            </div>
        </HydrateClient>
    );
}

export default ProfilePage;
