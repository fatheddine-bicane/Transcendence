import { getLocale } from 'next-intl/server';
import { RequireAccess } from '@/components/Auth/RequireAccess';
import { DashboardSidebar } from '@/components/Dashboard/DashboardSidebar';
import { getLocaleTxtDir } from '@/i18n/routing';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@repo/ui/components/ui/sidebar';
import { TooltipProvider } from '@repo/ui/components/ui/tooltip';

async function DashboardLayout({ children }: { children: React.ReactNode }) {
    const locale = await getLocale();
    const contentDir = getLocaleTxtDir(locale);

    const inset = (
        <SidebarInset dir={contentDir}>
            <header className="border-sidebar-border flex h-12 shrink-0 items-center gap-2 border-b px-3">
                <SidebarTrigger />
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
                </SidebarProvider>
            </TooltipProvider>
        </RequireAccess>
    );
}

export default DashboardLayout;
