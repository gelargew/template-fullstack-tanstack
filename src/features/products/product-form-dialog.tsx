import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { type Product, type ProductInput, productInputSchema } from '@/db/schema/products'
import { orpc } from '@/lib/orpc/query'

const EMPTY: ProductInput = { name: '', description: null, price: '', sku: '', active: true }

/**
 * One dialog for create and edit — `product` present means edit. template-nextjs
 * ships two near-identical components (ProductAddDialog + ProductEditDialog) that
 * have to be kept in sync by hand.
 */
export function ProductFormDialog({
  open,
  onOpenChange,
  product,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  product?: Product
}) {
  const queryClient = useQueryClient()

  // The resolver is the same drizzle-zod schema the server validates with, so
  // the browser and the database can't disagree about what's valid.
  const form = useForm<ProductInput>({
    resolver: zodResolver(productInputSchema),
    defaultValues: EMPTY,
  })

  useEffect(() => {
    if (!open) return
    form.reset(
      product
        ? {
            name: product.name,
            description: product.description,
            price: product.price,
            sku: product.sku,
            active: product.active,
          }
        : EMPTY,
    )
  }, [open, product, form])

  async function onSettled() {
    // Invalidate once, at the query level. template-nextjs does this three
    // times over (revalidatePath + invalidateQueries + a manual refetch).
    await queryClient.invalidateQueries({ queryKey: orpc.product.list.key() })
  }

  const create = useMutation(orpc.product.create.mutationOptions())
  const update = useMutation(orpc.product.update.mutationOptions())
  const pending = create.isPending || update.isPending

  async function onSubmit(values: ProductInput) {
    try {
      if (product) {
        await update.mutateAsync({ ...values, id: product.id })
      } else {
        await create.mutateAsync(values)
      }
      await onSettled()
      toast.success(product ? 'Product updated' : 'Product created')
      onOpenChange(false)
    } catch (error) {
      // The server tags SKU conflicts so they land on the right field instead
      // of in an anonymous toast.
      const conflictField = (error as { data?: { field?: string } })?.data?.field
      const message = error instanceof Error ? error.message : 'Something went wrong.'
      if (conflictField === 'sku') {
        form.setError('sku', { message })
      } else {
        toast.error(message)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{product ? 'Edit product' : 'New product'}</DialogTitle>
          <DialogDescription>
            {product ? `Update “${product.name}”.` : 'Add a product to the catalogue.'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Standing desk" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="sku"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>SKU</FormLabel>
                    <FormControl>
                      <Input placeholder="DESK-001" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price</FormLabel>
                    <FormControl>
                      <Input inputMode="decimal" placeholder="499.00" {...field} />
                    </FormControl>
                    <FormDescription>Stored exactly, as a decimal string.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="Optional"
                      {...field}
                      value={field.value ?? ''}
                      onChange={(event) => field.onChange(event.target.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="active"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Active</FormLabel>
                    <FormDescription>Inactive products stay hidden from customers.</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={pending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? 'Saving…' : product ? 'Save changes' : 'Create product'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
