import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: Array<ClassValue>) {
  return twMerge(clsx(inputs))
}

/** `1234.5` -> `$1,234.50`. Prices are strings because pg returns numerics as strings. */
export function formatPrice(value: string | number) {
  const n = typeof value === 'string' ? Number(value) : value
  return Number.isFinite(n)
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
    : '—'
}

export function formatDate(value: Date | string) {
  const d = typeof value === 'string' ? new Date(value) : value
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(d)
}
