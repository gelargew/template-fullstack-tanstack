import { index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { createInsertSchema } from 'drizzle-zod'
import { z } from 'zod'
import { user } from './auth'

export const sizeSchema = z
  .object({
    width: z.number().int().min(240).max(4096),
    height: z.number().int().min(240).max(4096),
  })
  .refine((s) => s.width * s.height <= 12_000_000, 'Maximum size is 12 megapixels')
export type BannerSize = z.infer<typeof sizeSchema>
export const purposeSchema = z.enum(['promo', 'product', 'education', 'event', 'service', 'brand'])
export type BannerPurpose = z.infer<typeof purposeSchema>
export const compositionSchema = z.object({
  purpose: purposeSchema.optional(),
  offer: z.string().max(40).optional(),
  details: z.string().max(160).optional(),
  headline: z.string().max(160),
  subtitle: z.string().max(240),
  cta: z.string().max(40),
  layout: z.enum(['auto', 'left', 'bottom']),
  focalX: z.number().min(0).max(100),
  focalY: z.number().min(0).max(100),
  showLogo: z.boolean(),
})
export type Composition = z.infer<typeof compositionSchema>
export const defaultComposition: Composition = {
  headline: '',
  subtitle: '',
  cta: '',
  layout: 'auto',
  focalX: 50,
  focalY: 50,
  showLogo: true,
}
export const settingsSchema = z.object({
  purpose: z.union([z.literal('auto'), purposeSchema]).optional(),
  sizes: z
    .array(sizeSchema)
    .min(1)
    .max(8)
    .refine(
      (sizes) => new Set(sizes.map((s) => `${s.width}x${s.height}`)).size === sizes.length,
      'Choose each size only once',
    ),
  referenceIds: z.array(z.uuid()).max(6),
  artworkId: z.uuid().nullable(),
  composition: compositionSchema,
  overrides: z
    .record(z.string().regex(/^\d+x\d+$/), compositionSchema)
    .refine((v) => Object.keys(v).length <= 8),
})
export type ProjectSettings = z.infer<typeof settingsSchema>
export const defaultSettings: ProjectSettings = {
  purpose: 'auto',
  sizes: [
    { width: 1080, height: 1080 },
    { width: 1080, height: 1920 },
    { width: 1920, height: 1080 },
  ],
  referenceIds: [],
  artworkId: null,
  composition: defaultComposition,
  overrides: {},
}

export const creativeProject = pgTable(
  'creative_project',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull().default('Untitled project'),
    brief: text('brief').notNull().default(''),
    settings: jsonb('settings').$type<ProjectSettings>().notNull(),
    version: integer('version').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('creative_project_owner_idx').on(t.ownerId, t.updatedAt)],
)

export const creativeAsset = pgTable(
  'creative_asset',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    tags: text('tags').notNull().default(''),
    collection: text('collection').notNull().default(''),
    source: text('source').$type<'upload' | 'generated'>().notNull().default('upload'),
    data: text('data').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('creative_asset_owner_idx').on(t.ownerId, t.createdAt)],
)

export const creativeVersion = pgTable(
  'creative_version',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    projectId: text('project_id')
      .notNull()
      .references(() => creativeProject.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    brief: text('brief').notNull(),
    settings: jsonb('settings').$type<ProjectSettings>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('creative_version_project_idx').on(t.projectId, t.createdAt)],
)

export const creativeJob = pgTable(
  'creative_job',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => creativeProject.id, { onDelete: 'cascade' }),
    instruction: text('instruction').notNull(),
    status: text('status').$type<'running' | 'completed' | 'failed'>().notNull(),
    assetId: text('asset_id').references(() => creativeAsset.id),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('creative_job_project_idx').on(t.projectId, t.createdAt)],
)

export const projectInputSchema = createInsertSchema(creativeProject)
  .pick({ name: true, brief: true, settings: true })
  .extend({
    name: z.string().trim().min(1).max(100),
    brief: z.string().max(4000),
    settings: settingsSchema,
  })
export type ProjectInput = z.infer<typeof projectInputSchema>
export const assetInputSchema = createInsertSchema(creativeAsset)
  .pick({ name: true, tags: true, collection: true })
  .extend({
    name: z.string().trim().min(1).max(160),
    tags: z.string().max(300),
    collection: z.string().max(80),
  })
export type CreativeProject = typeof creativeProject.$inferSelect
