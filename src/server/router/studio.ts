import { ORPCError } from '@orpc/server'
import { and, count, desc, eq, inArray, lt, or, sql } from 'drizzle-orm'
import { zipSync } from 'fflate'
import { z } from 'zod'
import type { DB } from '@/db'
import {
  assetInputSchema,
  creativeAsset,
  creativeJob,
  creativeProject,
  creativeVersion,
  defaultSettings,
  projectInputSchema,
} from '@/db/schema/studio'
import { sizeKey } from '@/features/studio/design'
import { resolvePurpose, resolveSettings } from '@/features/studio/purpose'
import { studioSearchSchema } from '@/features/studio/search'
import { env } from '@/lib/env.server'
import { protectedProcedure } from '@/lib/orpc/procedures'
import { paginateQuery } from '@/lib/paginate'
import { likePattern } from '@/lib/sql'
import { generateArtwork } from '@/server/studio/provider'
import { normalizeImage, renderBanner } from '@/server/studio/render'
import { loadArtwork, publicMediaUrl, storeArtwork, storeMedia } from '@/server/studio/storage'

const idInput = z.object({ id: z.uuid() })
const assetColumns = {
  id: creativeAsset.id,
  name: creativeAsset.name,
  tags: creativeAsset.tags,
  collection: creativeAsset.collection,
  source: creativeAsset.source,
  width: creativeAsset.width,
  height: creativeAsset.height,
  createdAt: creativeAsset.createdAt,
}
async function ownedProject(db: DB, id: string, ownerId: string) {
  const [row] = await db
    .select()
    .from(creativeProject)
    .where(and(eq(creativeProject.id, id), eq(creativeProject.ownerId, ownerId)))
  if (!row) throw new ORPCError('NOT_FOUND', { message: 'Project not found.' })
  return row
}
async function verifyAssets(db: DB, ownerId: string, ids: string[]) {
  const unique = [...new Set(ids)]
  if (!unique.length) return []
  const rows = await db
    .select()
    .from(creativeAsset)
    .where(and(eq(creativeAsset.ownerId, ownerId), inArray(creativeAsset.id, unique)))
  if (rows.length !== unique.length)
    throw new ORPCError('BAD_REQUEST', { message: 'One of the selected assets is unavailable.' })
  return rows
}
const projectWhere = (ownerId: string, q: string) =>
  and(
    eq(creativeProject.ownerId, ownerId),
    q ? sql`${creativeProject.name} ilike ${likePattern(q)}` : undefined,
  )

export const studioRouter = {
  capabilities: protectedProcedure
    .route({ method: 'GET', path: '/studio/capabilities' })
    .handler(() => ({ ai: !!env.OPENAI_API_KEY })),
  list: protectedProcedure
    .route({ method: 'GET', path: '/studio/projects' })
    .input(studioSearchSchema)
    .handler(({ input, context }) => {
      const where = projectWhere(context.user.id, input.q)
      return paginateQuery({
        page: input.page,
        pageSize: 12,
        count: async () =>
          (await context.db.select({ total: count() }).from(creativeProject).where(where))[0]
            ?.total ?? 0,
        rows: (offset) =>
          context.db
            .select()
            .from(creativeProject)
            .where(where)
            .orderBy(desc(creativeProject.updatedAt), desc(creativeProject.id))
            .limit(12)
            .offset(offset),
      })
    }),
  create: protectedProcedure
    .route({ method: 'POST', path: '/studio/projects' })
    .input(projectInputSchema)
    .handler(async ({ input, context }) => {
      await verifyAssets(context.db, context.user.id, [
        ...input.settings.referenceIds,
        ...(input.settings.artworkId ? [input.settings.artworkId] : []),
      ])
      const [row] = await context.db
        .insert(creativeProject)
        .values({
          ...input,
          settings: resolveSettings(input.brief, input.settings),
          ownerId: context.user.id,
        })
        .returning()
      return row
    }),
  get: protectedProcedure
    .route({ method: 'GET', path: '/studio/projects/{id}' })
    .input(idInput)
    .handler(async ({ input, context }) => {
      const project = await ownedProject(context.db, input.id, context.user.id)
      await context.db
        .update(creativeJob)
        .set({ status: 'failed', error: 'Generation was interrupted. Please retry.' })
        .where(
          and(
            eq(creativeJob.projectId, input.id),
            eq(creativeJob.status, 'running'),
            lt(creativeJob.createdAt, new Date(Date.now() - 360_000)),
          ),
        )
      const [versions, jobs] = await Promise.all([
        context.db
          .select({
            id: creativeVersion.id,
            label: creativeVersion.label,
            createdAt: creativeVersion.createdAt,
          })
          .from(creativeVersion)
          .where(eq(creativeVersion.projectId, input.id))
          .orderBy(desc(creativeVersion.createdAt))
          .limit(30),
        context.db
          .select()
          .from(creativeJob)
          .where(eq(creativeJob.projectId, input.id))
          .orderBy(desc(creativeJob.createdAt))
          .limit(30),
      ])
      return { project, versions, jobs }
    }),
  save: protectedProcedure
    .route({ method: 'PUT', path: '/studio/projects/{id}' })
    .input(projectInputSchema.extend({ id: z.uuid(), version: z.number().int().min(0) }))
    .handler(async ({ input, context }) => {
      await verifyAssets(context.db, context.user.id, [
        ...input.settings.referenceIds,
        ...(input.settings.artworkId ? [input.settings.artworkId] : []),
      ])
      const [row] = await context.db
        .update(creativeProject)
        .set({
          name: input.name,
          brief: input.brief,
          settings: resolveSettings(input.brief, input.settings),
          updatedAt: new Date(),
          version: input.version + 1,
        })
        .where(
          and(
            eq(creativeProject.id, input.id),
            eq(creativeProject.ownerId, context.user.id),
            eq(creativeProject.version, input.version),
          ),
        )
        .returning()
      if (!row)
        throw new ORPCError('CONFLICT', {
          message: 'This project changed in another tab. Reload it before saving.',
        })
      return row
    }),
  checkpoint: protectedProcedure
    .route({ method: 'POST', path: '/studio/projects/{id}/versions' })
    .input(idInput)
    .handler(async ({ input, context }) => {
      const p = await ownedProject(context.db, input.id, context.user.id)
      const [version] = await context.db
        .insert(creativeVersion)
        .values({ projectId: p.id, label: 'Saved version', brief: p.brief, settings: p.settings })
        .returning()
      return { id: version.id }
    }),
  restore: protectedProcedure
    .route({ method: 'POST', path: '/studio/projects/{id}/restore' })
    .input(idInput.extend({ versionId: z.uuid(), version: z.number().int() }))
    .handler(async ({ input, context }) => {
      const p = await ownedProject(context.db, input.id, context.user.id)
      const [snapshot] = await context.db
        .select()
        .from(creativeVersion)
        .where(and(eq(creativeVersion.id, input.versionId), eq(creativeVersion.projectId, p.id)))
      if (!snapshot) throw new ORPCError('NOT_FOUND')
      return context.db.transaction(async (tx) => {
        const [row] = await tx
          .update(creativeProject)
          .set({
            settings: snapshot.settings,
            brief: snapshot.brief,
            version: input.version + 1,
            updatedAt: new Date(),
          })
          .where(and(eq(creativeProject.id, p.id), eq(creativeProject.version, input.version)))
          .returning()
        if (!row)
          throw new ORPCError('CONFLICT', { message: 'Project changed. Reload before restoring.' })
        await tx.insert(creativeVersion).values({
          projectId: p.id,
          label: 'Before restore',
          brief: p.brief,
          settings: p.settings,
        })
        return row
      })
    }),
  duplicate: protectedProcedure
    .route({ method: 'POST', path: '/studio/projects/{id}/duplicate' })
    .input(idInput)
    .handler(async ({ input, context }) => {
      const p = await ownedProject(context.db, input.id, context.user.id)
      const [row] = await context.db
        .insert(creativeProject)
        .values({
          name: `${p.name.slice(0, 90)} — copy`,
          brief: p.brief,
          settings: p.settings,
          ownerId: context.user.id,
        })
        .returning()
      return row
    }),
  remove: protectedProcedure
    .route({ method: 'DELETE', path: '/studio/projects/{id}' })
    .input(idInput)
    .handler(async ({ input, context }) => {
      await ownedProject(context.db, input.id, context.user.id)
      await context.db
        .delete(creativeProject)
        .where(and(eq(creativeProject.id, input.id), eq(creativeProject.ownerId, context.user.id)))
      return { id: input.id }
    }),
  assets: protectedProcedure
    .route({ method: 'GET', path: '/studio/assets' })
    .input(studioSearchSchema)
    .handler(({ input, context }) => {
      const where = and(
        eq(creativeAsset.ownerId, context.user.id),
        input.q
          ? or(
              sql`${creativeAsset.name} ilike ${likePattern(input.q)}`,
              sql`${creativeAsset.tags} ilike ${likePattern(input.q)}`,
              sql`${creativeAsset.collection} ilike ${likePattern(input.q)}`,
            )
          : undefined,
      )
      return paginateQuery({
        page: input.page,
        pageSize: 24,
        count: async () =>
          (await context.db.select({ total: count() }).from(creativeAsset).where(where))[0]
            ?.total ?? 0,
        rows: (offset) =>
          context.db
            .select(assetColumns)
            .from(creativeAsset)
            .where(where)
            .orderBy(desc(creativeAsset.createdAt), desc(creativeAsset.id))
            .limit(24)
            .offset(offset),
      })
    }),
  upload: protectedProcedure
    .route({ method: 'POST', path: '/studio/assets' })
    .input(
      assetInputSchema.extend({
        data: z
          .string()
          .max(11_200_000)
          .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/),
      }),
    )
    .handler(async ({ input, context }) => {
      const bytes = Buffer.from(input.data.split(',')[1], 'base64')
      if (bytes.length > 8 * 1024 * 1024)
        throw new ORPCError('BAD_REQUEST', { message: 'Images must be smaller than 8 MB.' })
      let normalized: Awaited<ReturnType<typeof normalizeImage>>
      try {
        normalized = await normalizeImage(bytes)
      } catch {
        throw new ORPCError('BAD_REQUEST', {
          message:
            'Could not read this image. Use a PNG, JPEG or WebP under 8 MB and 24 megapixels.',
        })
      }
      const stored = await storeArtwork(normalized)
      const [row] = await context.db
        .insert(creativeAsset)
        .values({
          ...stored,
          ownerId: context.user.id,
          name: input.name,
          tags: input.tags,
          collection: input.collection,
        })
        .returning(assetColumns)
      return row
    }),
  updateAsset: protectedProcedure
    .route({ method: 'PUT', path: '/studio/assets/{id}' })
    .input(assetInputSchema.extend(idInput.shape))
    .handler(async ({ input, context }) => {
      const [row] = await context.db
        .update(creativeAsset)
        .set({ name: input.name, tags: input.tags, collection: input.collection })
        .where(and(eq(creativeAsset.id, input.id), eq(creativeAsset.ownerId, context.user.id)))
        .returning(assetColumns)
      if (!row) throw new ORPCError('NOT_FOUND')
      return row
    }),
  generate: protectedProcedure
    .route({ method: 'POST', path: '/studio/projects/{id}/generate' })
    .input(idInput.extend({ requestId: z.uuid(), instruction: z.string().max(2000) }))
    .handler(async ({ input, context }) => {
      if (!env.OPENAI_API_KEY)
        throw new ORPCError('PRECONDITION_FAILED', {
          message: 'AI generation is not configured. You can still use uploaded artwork.',
        })
      const p = await ownedProject(context.db, input.id, context.user.id)
      if (!p.brief.trim())
        throw new ORPCError('BAD_REQUEST', { message: 'Describe your idea first.' })
      const claimed = await context.db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${context.user.id}))`)
        const [existing] = await tx
          .select()
          .from(creativeJob)
          .where(eq(creativeJob.id, input.requestId))
        if (existing) {
          if (existing.projectId !== p.id) throw new ORPCError('CONFLICT')
          return false
        }
        const running = await tx
          .select({ id: creativeJob.id })
          .from(creativeJob)
          .innerJoin(creativeProject, eq(creativeJob.projectId, creativeProject.id))
          .where(
            and(
              eq(creativeProject.ownerId, context.user.id),
              eq(creativeJob.status, 'running'),
              sql`${creativeJob.createdAt} > ${new Date(Date.now() - 360_000)}`,
            ),
          )
        if (running.length)
          throw new ORPCError('CONFLICT', { message: 'Your current generation is still running.' })
        await tx.insert(creativeJob).values({
          id: input.requestId,
          projectId: p.id,
          instruction: input.instruction,
          status: 'running',
        })
        return true
      })
      if (!claimed) return { id: input.requestId }
      try {
        const assets = await verifyAssets(context.db, context.user.id, [
          ...p.settings.referenceIds,
          ...(p.settings.artworkId && input.instruction ? [p.settings.artworkId] : []),
        ])
        const refs = await Promise.all(
          p.settings.referenceIds.map((id) => loadArtwork(assets.find((a) => a.id === id)!.data)),
        )
        const current = input.instruction
          ? await (async () => {
              const asset = assets.find((a) => a.id === p.settings.artworkId)
              return asset ? loadArtwork(asset.data) : undefined
            })()
          : undefined
        const bytes = await generateArtwork(
          p.brief,
          input.instruction,
          refs,
          current,
          resolvePurpose(p.brief, p.settings.purpose),
        )
        const normalized = await storeArtwork(await normalizeImage(bytes))
        await context.db.transaction(async (tx) => {
          const [asset] = await tx
            .insert(creativeAsset)
            .values({
              ...normalized,
              ownerId: context.user.id,
              name: `${p.name} — artwork`,
              source: 'generated',
            })
            .returning()
          const settings = { ...p.settings, artworkId: asset.id }
          await tx.insert(creativeVersion).values({
            projectId: p.id,
            label: input.instruction ? 'Refined artwork' : 'New direction',
            brief: p.brief,
            settings,
          })
          await tx
            .update(creativeProject)
            .set({ settings, version: p.version + 1, updatedAt: new Date() })
            .where(and(eq(creativeProject.id, p.id), eq(creativeProject.version, p.version)))
          await tx
            .update(creativeJob)
            .set({ status: 'completed', assetId: asset.id })
            .where(eq(creativeJob.id, input.requestId))
        })
      } catch (error) {
        const message =
          error instanceof Error && !error.name.includes('Timeout')
            ? error.message
            : 'Generation timed out. Please retry.'
        await context.db
          .update(creativeJob)
          .set({ status: 'failed', error: message.slice(0, 400) })
          .where(eq(creativeJob.id, input.requestId))
      }
      return { id: input.requestId }
    }),
  export: protectedProcedure
    .route({ method: 'POST', path: '/studio/projects/{id}/export' })
    .input(
      idInput.extend({
        sizes: z
          .array(z.string().regex(/^\d+x\d+$/))
          .min(1)
          .max(8),
        format: z.enum(['png', 'jpg']),
      }),
    )
    .handler(async ({ input, context }) => {
      const p = await ownedProject(context.db, input.id, context.user.id)
      const sizes = p.settings.sizes.filter((s) => input.sizes.includes(sizeKey(s)))
      if (sizes.length !== new Set(input.sizes).size)
        throw new ORPCError('BAD_REQUEST', { message: 'Choose sizes from this project.' })
      const [artwork] = await verifyAssets(
        context.db,
        context.user.id,
        p.settings.artworkId ? [p.settings.artworkId] : [],
      )
      const renderArtwork = artwork ? { ...artwork, data: await loadArtwork(artwork.data) } : null
      const files: Record<string, Uint8Array> = {}
      const name = p.name.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 80) || 'bca-creative'
      for (const size of sizes) {
        try {
          files[`${name}-${sizeKey(size)}.${input.format}`] = await renderBanner(
            size,
            p.settings.overrides[sizeKey(size)] ?? p.settings.composition,
            renderArtwork,
            input.format,
          )
        } catch (error) {
          throw new ORPCError('BAD_REQUEST', {
            message: `${sizeKey(size)}: ${error instanceof Error ? error.message : 'Could not render output.'}`,
          })
        }
      }
      const zipped = sizes.length > 1
      const bytes = zipped ? zipSync(files, { level: 0 }) : Object.values(files)[0]
      const mime = zipped ? 'application/zip' : input.format === 'png' ? 'image/png' : 'image/jpeg'
      const exportName = zipped ? `${name}.zip` : Object.keys(files)[0]
      const url = env.GCS_BUCKET
        ? publicMediaUrl(
            await storeMedia(
              Buffer.from(bytes),
              `exports/${crypto.randomUUID()}/${exportName}`,
              mime,
            ),
          )
        : null
      return {
        url,
        name: zipped ? `${name}.zip` : Object.keys(files)[0],
        mime: zipped ? 'application/zip' : input.format === 'png' ? 'image/png' : 'image/jpeg',
        data: Buffer.from(bytes).toString('base64'),
      }
    }),
}

export { defaultSettings }
