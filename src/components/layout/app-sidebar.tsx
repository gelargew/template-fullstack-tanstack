import { Link } from '@tanstack/react-router'
import { BoxIcon } from 'lucide-react'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import type { SessionUser } from '@/lib/auth/session'
import { clientEnv } from '@/lib/env.public'
import { NAV_ITEMS } from './nav-items'
import { UserMenu } from './user-menu'

export function AppSidebar({ user }: { user: SessionUser }) {
  const items = NAV_ITEMS.filter((item) => !item.requiresRole || item.requiresRole === user.role)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link to="/dashboard" search={{ q: '', page: 1 }}>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <BoxIcon className="size-4" />
                </div>
                <span className="truncate font-semibold">{clientEnv.VITE_APP_NAME}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Platform</SidebarGroupLabel>
          <SidebarMenu>
            {items.map((item) => (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton asChild tooltip={item.title}>
                  {/* `activeOptions.exact` keeps /dashboard from staying lit on
                      every child route. The `before:` bar is the active
                      indicator: it grows from nothing rather than blinking on. */}
                  <Link
                    to={item.to}
                    activeOptions={{ exact: item.to === '/dashboard' }}
                    activeProps={{ 'data-active': true }}
                    className="group/nav relative before:absolute before:top-1/2 before:left-0 before:h-0 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-primary before:transition-[height] before:duration-300 data-[active=true]:before:h-4"
                  >
                    <item.icon className="size-4 transition-transform duration-300 group-hover/nav:scale-110" />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem className="flex items-center justify-between gap-2 group-data-[collapsible=icon]:hidden">
            <span className="pl-2 text-xs text-muted-foreground">Theme</span>
            <ThemeToggle />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <UserMenu user={user} />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
