import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { user } from '@/db/schema'
import { auth } from '@/lib/auth/auth'
import { env } from '@/lib/env.server'

/**
 * Idempotent: safe to run repeatedly. Run with `bun run db:seed`.
 *
 * The admin is created through better-auth rather than a raw insert, so the
 * password is hashed exactly the way sign-in expects.
 */

async function seedAdmin() {
  const existing = await db.query.user.findFirst({
    where: eq(user.email, env.SEED_ADMIN_EMAIL),
    columns: { id: true },
  })

  if (!existing) {
    await auth.api.signUpEmail({
      body: {
        name: 'Admin',
        email: env.SEED_ADMIN_EMAIL,
        password: env.SEED_ADMIN_PASSWORD,
      },
    })
    console.log(`created admin ${env.SEED_ADMIN_EMAIL}`)
  }

  // `role` is `input: false` in the auth config, so it can only be set here or
  // through the admin procedure — never by the sign-up request itself.
  const [admin] = await db
    .update(user)
    .set({ role: 'admin', emailVerified: true })
    .where(eq(user.email, env.SEED_ADMIN_EMAIL))
    .returning({ id: user.id })

  if (!admin) throw new Error('Could not create or find the admin user')
  return admin.id
}

await seedAdmin()
process.exit(0)
