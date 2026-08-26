import { PencilIcon } from 'lucide-react'
import type { DataTableColumn } from '@/components/data-table/types'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Role } from '@/db/schema/auth'
import { formatDate } from '@/lib/utils'
import type { UserSortField } from './search'

export type UserRow = {
  id: string
  name: string
  email: string
  image: string | null
  emailVerified: boolean
  role: Role
  createdAt: Date
}

export function userColumns({
  onEdit,
  currentUserId,
}: {
  onEdit: (user: UserRow) => void
  currentUserId: string
}): Array<DataTableColumn<UserRow, UserSortField>> {
  return [
    {
      id: 'name',
      header: 'User',
      sortBy: 'name',
      cell: (row) => (
        <div className="flex min-w-48 items-center gap-3">
          <Avatar className="size-8">
            {row.image ? <AvatarImage src={row.image} alt="" /> : null}
            <AvatarFallback className="text-xs">
              {row.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">
              {row.name}
              {row.id === currentUserId ? (
                <span className="ml-2 text-xs text-muted-foreground">(you)</span>
              ) : null}
            </p>
            <p className="text-xs text-muted-foreground">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      sortBy: 'role',
      cell: (row) => (
        <Badge variant={row.role === 'admin' ? 'default' : 'secondary'} className="capitalize">
          {row.role}
        </Badge>
      ),
    },
    {
      id: 'emailVerified',
      header: 'Email',
      className: 'hidden sm:table-cell',
      cell: (row) => (
        <span className="text-sm text-muted-foreground">
          {row.emailVerified ? 'Verified' : 'Unverified'}
        </span>
      ),
    },
    {
      id: 'createdAt',
      header: 'Joined',
      sortBy: 'createdAt',
      className: 'hidden md:table-cell',
      cell: (row) => (
        <span className="text-sm text-muted-foreground">{formatDate(row.createdAt)}</span>
      ),
    },
    {
      id: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'w-12',
      cell: (row) => (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit ${row.name}`}
          onClick={() => onEdit(row)}
        >
          <PencilIcon className="size-4" />
        </Button>
      ),
    },
  ]
}
