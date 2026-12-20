import { RequireAccess } from '@/components/Auth/RequireAccess';
import { DashboardSidebar } from '@/components/Dashboard/DashboardSidebar';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@repo/ui/components/ui/sidebar';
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

function DashboardLayout({ children }: LayoutProps<'/dashboard'>) {
    return (
        <RequireAccess>
            <TooltipProvider>
                <SidebarProvider>
                    <AuthenticatedSidebar />
                    <SidebarInset>
                        <header className="border-sidebar-border flex h-12 shrink-0 items-center gap-2 border-b px-3">
                            <SidebarTrigger />
                        </header>
                        <div className="flex flex-1 flex-col p-4">{children}</div>
                    </SidebarInset>
                </SidebarProvider>
            </TooltipProvider>
        </RequireAccess>
    );
}

export default DashboardLayout;
