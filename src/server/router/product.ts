import { ORPCError } from '@orpc/server'
import { and, asc, count, desc, eq, ilike, or } from 'drizzle-orm'
import { z } from 'zod'
import { product, productInputSchema, productSelectSchema } from '@/db/schema/products'
import { productSearchSchema } from '@/features/products/search'
import { protectedProcedure } from '@/lib/orpc/procedures'
import { paginateQuery } from '@/lib/paginate'
import { isUniqueViolation, likePattern } from '@/lib/sql'

const SORT_COLUMNS = {
  name: product.name,
  sku: product.sku,
  price: product.price,
  createdAt: product.createdAt,
  updatedAt: product.updatedAt,
} as const

const SKU_CONSTRAINT = 'product_sku_unique'

const idInput = z.object({ id: z.string().min(1) })

const paginatedProducts = z.object({
  data: z.array(productSelectSchema),
  pagination: z.object({
    page: z.number(),
    pageSize: z.number(),
    total: z.number(),
    totalPages: z.number(),
  }),
})

/** Surfaces the unique-SKU constraint as a field error the form can render. */
function skuConflict(sku: string) {
  return new ORPCError('CONFLICT', {
    message: `SKU "${sku}" is already in use.`,
    data: { field: 'sku' as const },
  })
}

/**
 * Uniqueness is enforced by the index, not by a pre-flight `SELECT`: two
 * concurrent creates would both pass the check and one would then die with an
 * unhandled 23505 (a 500 the form cannot act on).
 */
async function withSkuConflict<T>(sku: string, run: () => Promise<T>) {
  try {
    return await run()
  } catch (error) {
    if (isUniqueViolation(error, SKU_CONSTRAINT)) throw skuConflict(sku)
    throw error
  }
}

export const productRouter = {
  list: protectedProcedure
    .route({ method: 'GET', path: '/products' })
    .input(productSearchSchema)
    .output(paginatedProducts)
    .handler(async ({ input, context }) => {
      const filters = [
        input.q
          ? or(ilike(product.name, likePattern(input.q)), ilike(product.sku, likePattern(input.q)))
          : undefined,
        input.active === undefined ? undefined : eq(product.active, input.active),
      ].filter((f) => f !== undefined)

      const where = filters.length ? and(...filters) : undefined
      // The `id` tiebreaker is not cosmetic. `ORDER BY price LIMIT/OFFSET` over
      // tied values has no defined order, so the same row can appear on two
      // pages while another is skipped entirely. Small tables often look fine by
      // accident; the plan changes and it silently breaks.
      const column = SORT_COLUMNS[input.sort]
      const orderBy =
        input.dir === 'asc' ? [asc(column), asc(product.id)] : [desc(column), asc(product.id)]

      return paginateQuery({
        page: input.page,
        pageSize: input.pageSize,
        count: async () => {
          const [totals] = await context.db.select({ total: count() }).from(product).where(where)
          return totals?.total ?? 0
        },
        rows: (offset) =>
          context.db
            .select()
            .from(product)
            .where(where)
            .orderBy(...orderBy)
            .limit(input.pageSize)
            .offset(offset),
      })
    }),

  create: protectedProcedure
    .route({ method: 'POST', path: '/products' })
    .input(productInputSchema)
    .output(productSelectSchema)
    .handler(({ input, context }) =>
      withSkuConflict(input.sku, async () => {
        const [row] = await context.db
          .insert(product)
          .values({ ...input, createdBy: context.user.id })
          .returning()
        return row
      }),
    ),

  update: protectedProcedure
    .route({ method: 'PUT', path: '/products/{id}' })
    .input(productInputSchema.extend(idInput.shape))
    .output(productSelectSchema)
    .handler(({ input, context }) =>
      withSkuConflict(input.sku, async () => {
        const { id, ...values } = input

        const [row] = await context.db
          .update(product)
          .set({ ...values, updatedBy: context.user.id })
          .where(eq(product.id, id))
          .returning()

        if (!row) throw new ORPCError('NOT_FOUND', { message: 'Product not found.' })
        return row
      }),
    ),

  remove: protectedProcedure
    .route({ method: 'DELETE', path: '/products/{id}' })
    .input(idInput)
    .output(idInput)
    .handler(async ({ input, context }) => {
      const [row] = await context.db
        .delete(product)
        .where(eq(product.id, input.id))
        .returning({ id: product.id })

      if (!row) throw new ORPCError('NOT_FOUND', { message: 'Product not found.' })
      return row
    }),
}
