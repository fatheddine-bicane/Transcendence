import { Suspense } from 'react';
import { getLocale } from 'next-intl/server';
import { RequireAccess } from '@/components/Auth/RequireAccess';
import { DashboardSidebar } from '@/components/Dashboard/DashboardSidebar';
import { ProfilePictureProvider } from '@/components/Profile/ProfilePictureMenu';
import { UserProfileMenu } from '@/components/Dashboard/UserProfileMenu';
import { LocaleSwitcher } from '@/components/ui/localeSwitcher';
import { getLocaleLabel, getLocaleTxtDir } from '@/i18n/routing';
import { getQueryClient, trpc } from '@/trpc/server';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@repo/ui/components/ui/sidebar';
import { Skeleton } from '@repo/ui/components/ui/skeleton';
import { TooltipProvider } from '@repo/ui/components/ui/tooltip';

async function AuthenticatedUserMenu() {
    const queryClient = getQueryClient();
    const profile = await queryClient.query(trpc.auth.profile.queryOptions());

    return (
        <UserProfileMenu
            firstName={profile?.firstName ?? ''}
            lastName={profile?.lastName ?? ''}
            email={profile?.email ?? ''}
        />
    );
}

async function DashboardLayout({ children }: { children: React.ReactNode }) {
    const locale = await getLocale();
    const contentDir = getLocaleTxtDir(locale);
    const localeLabel = getLocaleLabel(locale);

    const inset = (
        <SidebarInset dir={contentDir}>
            <header className="border-sidebar-border flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
                <SidebarTrigger />
                <div className="flex items-center gap-2">
                    <LocaleSwitcher locale={locale}>
                        <span className="hidden sm:inline">{localeLabel.name}</span>
                    </LocaleSwitcher>
                    <Suspense fallback={<Skeleton className="h-8 w-32" />}>
                        <AuthenticatedUserMenu />
                    </Suspense>
                </div>
            </header>
            <div className="flex min-w-0 flex-1 flex-col overflow-x-clip p-4">{children}</div>
        </SidebarInset>
    );

    return (
        <RequireAccess>
            <TooltipProvider>
                {/*
                  Shell flex stays LTR so the sidebar gap matches the fixed panel.
                  Inset/sidebar set dir explicitly for page and nav text.
                */}
                <SidebarProvider style={{ direction: 'ltr' }}>
                    <ProfilePictureProvider>
                        {contentDir === 'rtl' ? (
                            <>
                                {inset}
                                <DashboardSidebar />
                            </>
                        ) : (
                            <>
                                <DashboardSidebar />
                                {inset}
                            </>
                        )}
                    </ProfilePictureProvider>
                </SidebarProvider>
            </TooltipProvider>
        </RequireAccess>
    );
}

export default DashboardLayout;
