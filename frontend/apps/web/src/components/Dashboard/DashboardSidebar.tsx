import { CalendarClock, CalendarDays, SlidersHorizontal, Users, Home } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getLocaleTxtDir } from '@/i18n/routing';
import { ProfilePictureMenu } from '@/components/Profile/ProfilePictureMenu';
import { SidebarSignOut } from '@/components/Dashboard/SidebarSignOut';
import { getValidAccessToken, isCounselorAccessToken, isPatientAccessToken } from '@/lib/api/auth';
import { routes } from '@/lib/routes';
import { getQueryClient, trpc } from '@/trpc/server';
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
    const locale = await getLocale();
    const side = getLocaleTxtDir(locale) === 'rtl' ? 'right' : 'left';
    const accessToken = await getValidAccessToken();
    const isPatient = accessToken != null && isPatientAccessToken(accessToken);
    const isCounselor = accessToken != null && isCounselorAccessToken(accessToken);
    let isApprovedCounselor = false;
    if (isCounselor) {
        const queryClient = getQueryClient();
        const review = await queryClient.query(trpc.counselors.myReview.queryOptions());
        isApprovedCounselor = review.review_status === 'APPROVED';
    }

    return (
        <Sidebar collapsible="icon" side={side} dir={side === 'right' ? 'rtl' : 'ltr'}>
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
                                    tooltip={t('home')}
                                >
                                    <Home />
                                    <span>{t('home')}</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                            {isApprovedCounselor && (
                                <>
                                    <SidebarMenuItem>
                                        <SidebarMenuButton
                                            render={<Link href="/dashboard" />}
                                            tooltip={t('appointments')}
                                        >
                                            <CalendarDays />
                                            <span>{t('appointments')}</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                    <SidebarMenuItem>
                                        <SidebarMenuButton
                                            render={<Link href={routes.availability} />}
                                            tooltip={t('availability')}
                                        >
                                            <CalendarClock />
                                            <span>{t('availability')}</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                </>
                            )}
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
                    <ProfilePictureMenu counselor={isCounselor} />
                    <SidebarSignOut label={t('logout')} />
                </SidebarMenu>
            </SidebarFooter>

            <SidebarRail />
        </Sidebar>
    );
}

export { DashboardSidebar };
