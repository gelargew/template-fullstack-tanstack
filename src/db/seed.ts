import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { product, user } from '@/db/schema'
import { auth } from '@/lib/auth/auth'
import { env } from '@/lib/env.server'

/**
 * Idempotent: safe to run repeatedly. Run with `bun run db:seed`.
 *
 * The admin is created through better-auth rather than a raw insert, so the
 * password is hashed exactly the way sign-in expects.
 */

const PRODUCTS = [
  {
    sku: 'DESK-001',
    name: 'Standing desk',
    price: '649.00',
    description: 'Electric sit/stand, 160×80cm.',
    active: true,
  },
  {
    sku: 'CHAIR-001',
    name: 'Task chair',
    price: '389.50',
    description: 'Mesh back, adjustable lumbar.',
    active: true,
  },
  { sku: 'LAMP-001', name: 'Desk lamp', price: '79.99', description: null, active: true },
  {
    sku: 'MAT-001',
    name: 'Anti-fatigue mat',
    price: '119.00',
    description: 'For standing sessions.',
    active: false,
  },
  {
    sku: 'MON-001',
    name: 'Monitor arm',
    price: '149.00',
    description: 'Single, gas spring.',
    active: true,
  },
  {
    sku: 'HUB-001',
    name: 'USB-C dock',
    price: '229.00',
    description: '11-in-1, 100W passthrough.',
    active: true,
  },
  { sku: 'CBL-001', name: 'Cable tray', price: '44.00', description: null, active: false },
  {
    sku: 'KB-001',
    name: 'Split keyboard',
    price: '299.00',
    description: 'Hot-swappable, wireless.',
    active: true,
  },
  { sku: 'MOU-001', name: 'Vertical mouse', price: '89.00', description: null, active: true },
  {
    sku: 'RIS-001',
    name: 'Laptop riser',
    price: '69.00',
    description: 'Aluminium, folding.',
    active: true,
  },
  {
    sku: 'ACS-001',
    name: 'Acoustic panel',
    price: '54.00',
    description: 'Felt, 60×60cm.',
    active: true,
  },
  { sku: 'PLT-001', name: 'Desk plant', price: '24.00', description: null, active: true },
]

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

async function seedProducts(adminId: string) {
  const inserted = await db
    .insert(product)
    .values(PRODUCTS.map((p) => ({ ...p, createdBy: adminId })))
    .onConflictDoNothing({ target: product.sku })
    .returning({ id: product.id })

  console.log(
    `inserted ${inserted.length} product(s), skipped ${PRODUCTS.length - inserted.length}`,
  )
}

export async function seed() {
  const adminId = await seedAdmin()
  await seedProducts(adminId)
  return { adminId }
}

// Only runs when invoked directly (`bun run db:seed`), so tests and scripts can
// import `seed()` without the process exiting underneath them.
if (import.meta.main) {
  await seed()
  console.log(`\nSign in with ${env.SEED_ADMIN_EMAIL} / ${env.SEED_ADMIN_PASSWORD}`)
  process.exit(0)
}
