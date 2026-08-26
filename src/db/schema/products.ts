import { relations } from 'drizzle-orm'
import { boolean, numeric, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema } from 'drizzle-zod'
import { z } from 'zod'
import { user } from './auth'

export const product = pgTable('product', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull(),
  description: text('description'),
  // node-postgres returns `numeric` as a string. Keep it a string end-to-end
  // rather than round-tripping through a float and losing cents.
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  sku: text('sku').notNull().unique(),
  active: boolean('active').default(true).notNull(),
  createdBy: text('created_by')
    .notNull()
    .references(() => user.id, { onDelete: 'restrict' }),
  updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
})

export const productRelations = relations(product, ({ one }) => ({
  creator: one(user, {
    fields: [product.createdBy],
    references: [user.id],
    relationName: 'productCreator',
  }),
  updater: one(user, {
    fields: [product.updatedBy],
    references: [user.id],
    relationName: 'productUpdater',
  }),
}))

export type Product = typeof product.$inferSelect

export const productSelectSchema = createSelectSchema(product)

/**
 * The single source of truth for product input, derived from the table itself.
 * Used by the oRPC procedure's `.input()` AND as the react-hook-form resolver,
 * so the browser and the server can never disagree about what is valid.
 */
export const productInputSchema = createInsertSchema(product)
  .pick({ name: true, description: true, price: true, sku: true, active: true })
  .extend({
    name: z.string().min(1, 'Name is required').max(200),
    // `.nullable()` before `.transform()` on purpose: input and output stay
    // `string | null`, which is what lets one schema be both the react-hook-form
    // resolver and the procedure input without a separate form type.
    description: z
      .string()
      .max(2000)
      .nullable()
      .transform((value) => (value?.trim() ? value.trim() : null)),
    price: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Use a number with up to 2 decimals, e.g. 19.99'),
    sku: z
      .string()
      .min(1, 'SKU is required')
      .max(64)
      .regex(/^[A-Z0-9][A-Z0-9-_]*$/i, 'Letters, numbers, dashes and underscores only'),
    active: z.boolean(),
  })

export type ProductInput = z.infer<typeof productInputSchema>
