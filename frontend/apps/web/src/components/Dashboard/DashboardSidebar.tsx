import { CalendarDays, SlidersHorizontal, Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SidebarSignOut } from '@/components/Dashboard/SidebarSignOut';
import { getValidAccessToken, isPatientAccessToken } from '@/lib/api/auth';
import { routes } from '@/lib/routes';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarRail,
} from '@repo/ui/components/ui/sidebar';

async function DashboardSidebar() {
    const t = await getTranslations('sidenav');
    const accessToken = await getValidAccessToken();
    const isPatient = accessToken != null && isPatientAccessToken(accessToken);

    return (
        <Sidebar collapsible="icon">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            render={<Link href="/dashboard" />}
                            tooltip={t('brand')}
                        >
                            <span className="font-jakarta text-primary text-base font-semibold">
                                {t('brand')}
                            </span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <SidebarGroup>
                    <SidebarGroupLabel>{t('menu')}</SidebarGroupLabel>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    render={<Link href="/dashboard" />}
                                    tooltip={t('appointments')}
                                >
                                    <CalendarDays />
                                    <span>{t('appointments')}</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                            {isPatient && (
                                <>
                                    <SidebarMenuItem>
                                        <SidebarMenuButton
                                            render={<Link href={routes.preferences} />}
                                            tooltip={t('preferences')}
                                        >
                                            <SlidersHorizontal />
                                            <span>{t('preferences')}</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                    <SidebarMenuItem>
                                        <SidebarMenuButton
                                            render={<Link href={routes.counselors} />}
                                            tooltip={t('counselors')}
                                        >
                                            <Users />
                                            <span>{t('counselors')}</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                </>
                            )}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

            <SidebarFooter>
                <SidebarMenu>
                    <SidebarSignOut label={t('logout')} />
                </SidebarMenu>
            </SidebarFooter>

            <SidebarRail />
        </Sidebar>
    );
}

export { DashboardSidebar };
