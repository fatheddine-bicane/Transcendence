import { Suspense } from 'react';
import { RequireAccess } from '@/components/Auth/RequireAccess';
import { DashboardSidebar } from '@/components/Dashboard/DashboardSidebar';
import { UserProfileMenu } from '@/components/Dashboard/UserProfileMenu';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@repo/ui/components/ui/sidebar';
import { Skeleton } from '@repo/ui/components/ui/skeleton';
import { TooltipProvider } from '@repo/ui/components/ui/tooltip';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function AuthenticatedSidebar() {
    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());

    return (
        <HydrateClient>
            <DashboardSidebar permissions={me.permissions} />
        </HydrateClient>
    );
}

async function AuthenticatedUserMenu() {
    const queryClient = getQueryClient();
    const profile = await queryClient.query(trpc.auth.profile.queryOptions());

    return (
        <UserProfileMenu
            firstName={profile.firstName}
            lastName={profile.lastName}
            email={profile.email}
            profilePictureId={profile.profilePictureId}
        />
    );
}

function DashboardLayout({ children }: LayoutProps<'/dashboard'>) {
    return (
        <RequireAccess>
            <TooltipProvider>
                <SidebarProvider>
                    <AuthenticatedSidebar />
                    <SidebarInset>
                        <header className="border-sidebar-border flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
                            <SidebarTrigger />
                            <Suspense fallback={<Skeleton className="h-8 w-32" />}>
                                <AuthenticatedUserMenu />
                            </Suspense>
                        </header>
                        <div className="flex flex-1 flex-col p-4">{children}</div>
                    </SidebarInset>
                </SidebarProvider>
            </TooltipProvider>
        </RequireAccess>
    );
}

export default DashboardLayout;
