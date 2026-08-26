import { LayoutDashboardIcon, type LucideIcon, PackageIcon, UsersIcon } from 'lucide-react'
import type { FileRouteTypes } from '@/routeTree.gen'

export type NavItem = {
  title: string
  /** Typed against the generated route tree — a typo is a build error. */
  to: FileRouteTypes['to']
  icon: LucideIcon
  /** Hidden unless the signed-in user has this role. */
  requiresRole?: 'admin'
}

/** The single list of dashboard nav entries. Add a page, add a line here. */
export const NAV_ITEMS: Array<NavItem> = [
  { title: 'Overview', to: '/dashboard', icon: LayoutDashboardIcon },
  { title: 'Products', to: '/dashboard/products', icon: PackageIcon },
  { title: 'Users', to: '/dashboard/users', icon: UsersIcon, requiresRole: 'admin' },
]
