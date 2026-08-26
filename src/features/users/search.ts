import { z } from 'zod'
import { ROLES } from '@/db/schema/auth'
import { listSearchSchema } from '@/lib/list-search'

export const userSearchSchema = listSearchSchema({
  sortFields: ['name', 'email', 'role', 'createdAt'],
  defaultSort: 'createdAt',
  defaultPageSize: 10,
  filters: {
    // Absent means "any role" — same convention as `booleanFilter`.
    role: z.enum(ROLES).optional().catch(undefined),
  },
})

export type UserSearch = z.infer<typeof userSearchSchema>
export type UserSortField = UserSearch['sort']

export const USER_SORT_LABELS: Record<UserSortField, string> = {
  name: 'Name',
  email: 'Email',
  role: 'Role',
  createdAt: 'Joined',
}

export const USER_PAGE_SIZES = [10, 25, 50] as const
