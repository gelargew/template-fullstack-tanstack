import { ORPCError } from '@orpc/server'
import { and, asc, count, desc, eq, ilike, or } from 'drizzle-orm'
import { z } from 'zod'
import { ROLES, updateUserSchema, user } from '@/db/schema/auth'
import { userSearchSchema } from '@/features/users/search'
import { adminProcedure } from '@/lib/orpc/procedures'
import { paginateQuery } from '@/lib/paginate'
import { likePattern } from '@/lib/sql'

const SORT_COLUMNS = {
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
} as const

/** Never expose password hashes or tokens — select columns explicitly. */
const userRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  image: z.string().nullable(),
  emailVerified: z.boolean(),
  role: z.enum(ROLES),
  createdAt: z.date(),
})

export const userRouter = {
  list: adminProcedure
    .route({ method: 'GET', path: '/users' })
    .input(userSearchSchema)
    .output(
      z.object({
        data: z.array(userRowSchema),
        pagination: z.object({
          page: z.number(),
          pageSize: z.number(),
          total: z.number(),
          totalPages: z.number(),
        }),
      }),
    )
    .handler(async ({ input, context }) => {
      const filters = [
        input.q
          ? or(ilike(user.name, likePattern(input.q)), ilike(user.email, likePattern(input.q)))
          : undefined,
        input.role === undefined ? undefined : eq(user.role, input.role),
      ].filter((f) => f !== undefined)

      const where = filters.length ? and(...filters) : undefined
      // `id` breaks ties so paging is deterministic — see the note in product.ts.
      // It matters more here: `role` has two distinct values, so almost every row
      // is a tie.
      const column = SORT_COLUMNS[input.sort]
      const orderBy =
        input.dir === 'asc' ? [asc(column), asc(user.id)] : [desc(column), asc(user.id)]

      return paginateQuery({
        page: input.page,
        pageSize: input.pageSize,
        count: async () => {
          const [totals] = await context.db.select({ total: count() }).from(user).where(where)
          return totals?.total ?? 0
        },
        rows: (offset) =>
          context.db
            .select({
              id: user.id,
              name: user.name,
              email: user.email,
              image: user.image,
              emailVerified: user.emailVerified,
              role: user.role,
              createdAt: user.createdAt,
            })
            .from(user)
            .where(where)
            .orderBy(...orderBy)
            .limit(input.pageSize)
            .offset(offset),
      })
    }),

  update: adminProcedure
    .route({ method: 'PUT', path: '/users/{id}' })
    .input(updateUserSchema)
    .output(userRowSchema)
    .handler(async ({ input, context }) => {
      // Without this an admin can demote themselves and lock the whole team out
      // of /dashboard/users with no way back except raw SQL.
      if (input.id === context.user.id && input.role !== 'admin') {
        throw new ORPCError('BAD_REQUEST', { message: 'You cannot remove your own admin role.' })
      }

      const [row] = await context.db
        .update(user)
        .set({ name: input.name, role: input.role })
        .where(eq(user.id, input.id))
        .returning({
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          emailVerified: user.emailVerified,
          role: user.role,
          createdAt: user.createdAt,
        })

      if (!row) throw new ORPCError('NOT_FOUND', { message: 'User not found.' })
      return row
    }),
}
