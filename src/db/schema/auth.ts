import { relations } from 'drizzle-orm'
import { boolean, index, pgTable, text, timestamp, unique } from 'drizzle-orm/pg-core'
import { createSelectSchema } from 'drizzle-zod'
import { z } from 'zod'

/**
 * better-auth core tables, matching what better-auth 1.7 expects at runtime.
 *
 * If you add a plugin that needs its own tables, regenerate with
 * `bunx auth@latest generate` and check the output against the installed
 * better-auth version.
 *
 * All instants are `timestamptz`. With a tz-naive `timestamp`, Postgres `now()`
 * writes local wall-clock while drizzle's `$onUpdate(() => new Date())` sends
 * UTC, so `updated_at` can land *before* `created_at` by the server's UTC offset.
 */

export const ROLES = ['user', 'admin'] as const
export type Role = (typeof ROLES)[number]

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  // Declared in `betterAuth({ user: { additionalFields } })` too, so the client
  // session type carries it. This is the column template-nextjs's RBAC layer
  // assumed existed but never created.
  role: text('role', { enum: ROLES }).default('user').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
})

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  // Every authenticated request looks a session up by user; without this it is
  // a sequential scan on the hottest table in the app.
  (table) => [index('session_user_id_idx').on(table.userId)],
)

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    // better-auth >= 1.7.3 identifies an account by (providerId, accountId) and
    // rejects a lookup that matches more than one row, so the database refuses
    // the duplicate instead. (1.7.0–1.7.2 keyed on a required `issuer` column,
    // which migration 0001 drops.)
    unique('account_provider_id_account_id_unique').on(table.providerId, table.accountId),
    index('account_user_id_idx').on(table.userId),
  ],
)

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
)

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}))

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}))

export type User = typeof user.$inferSelect
export type Session = typeof session.$inferSelect

export const userSelectSchema = createSelectSchema(user)

/** Fields an admin may change on another user. */
export const updateUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, 'Name is required').max(120),
  role: z.enum(ROLES),
})
