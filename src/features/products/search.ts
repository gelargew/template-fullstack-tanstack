import type { z } from 'zod'
import { booleanFilter, listSearchSchema } from '@/lib/list-search'

/**
 * The one definition of "how a product list can be queried". Consumed by the
 * route's `validateSearch`, by `product.list`'s `.input()`, and by every typed
 * `<Link search={...}>` that points at the products page.
 */
export const productSearchSchema = listSearchSchema({
  sortFields: ['name', 'sku', 'price', 'createdAt', 'updatedAt'],
  defaultSort: 'createdAt',
  defaultPageSize: 10,
  filters: {
    active: booleanFilter,
  },
})

export type ProductSearch = z.infer<typeof productSearchSchema>
export type ProductSortField = ProductSearch['sort']

export const PRODUCT_SORT_LABELS: Record<ProductSortField, string> = {
  name: 'Name',
  sku: 'SKU',
  price: 'Price',
  createdAt: 'Created',
  updatedAt: 'Updated',
}

export const PRODUCT_PAGE_SIZES = [10, 25, 50] as const
