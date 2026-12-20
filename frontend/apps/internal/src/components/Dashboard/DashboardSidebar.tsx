'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SidebarSignOut } from '@/components/Dashboard/SidebarSignOut';
import { hasPermission } from '@/lib/permissions';
import { dashboardNavItems, routes } from '@/lib/routes';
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

type DashboardSidebarProps = {
    permissions?: readonly string[];
};

function DashboardSidebar({ permissions }: DashboardSidebarProps) {
    const pathname = usePathname();

    const visibleNavItems = dashboardNavItems.filter(
        (item) => !item.permission || hasPermission(permissions, item.permission),
    );

    return (
        <Sidebar collapsible="icon">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            render={<Link href={routes.dashboard} />}
                            tooltip="Nafs Internal"
                        >
                            <span className="font-jakarta text-primary text-base font-semibold">
                                Nafs Internal
                            </span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <SidebarGroup>
                    <SidebarGroupLabel>Menu</SidebarGroupLabel>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            {visibleNavItems.map((item) => {
                                const Icon = item.icon;
                                const isActive = isNavItemActive(pathname, item);

                                return (
                                    <SidebarMenuItem key={item.href}>
                                        <SidebarMenuButton
                                            render={<Link href={item.href} />}
                                            tooltip={item.label}
                                            isActive={isActive}
                                        >
                                            <Icon />
                                            <span>{item.label}</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                );
                            })}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

            <SidebarFooter>
                <SidebarMenu>
                    <SidebarSignOut label="Sign out" />
                </SidebarMenu>
            </SidebarFooter>

            <SidebarRail />
        </Sidebar>
    );
}

function isNavItemActive(pathname: string, item: (typeof dashboardNavItems)[number]) {
    if (item.exact) {
        return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export { DashboardSidebar };
