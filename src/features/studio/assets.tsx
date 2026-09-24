import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Images, Search, Tag } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { assetInputSchema } from '@/db/schema/studio'
import { client } from '@/lib/orpc/client'
import { orpc } from '@/lib/orpc/query'
import { Route } from '@/routes/dashboard/assets'
import { mediaUrl } from './design'
import { EmptyState, UploadButton } from './shared'

type Asset = Awaited<ReturnType<typeof client.studio.assets>>['data'][number]
export function AssetsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/dashboard/assets' })
  const { data } = useSuspenseQuery(orpc.studio.assets.queryOptions({ input: search }))
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<Asset | null>(null)
  const [busy, setBusy] = useState(false)
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.studio.assets.key() })
  }
  async function save() {
    if (!editing) return
    setBusy(true)
    try {
      await client.studio.updateAsset({ ...assetInputSchema.parse(editing), id: editing.id })
      await refresh()
      setEditing(null)
      toast.success('Asset updated')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="studio-page">
      <div className="page-eyebrow">A HOME FOR YOUR INSPIRATION</div>
      <div className="page-heading">
        <div>
          <h1>
            Your creative library<span className="blue-period">.</span>
          </h1>
          <p>References, favorite visuals, and everything you create. All in one place.</p>
        </div>
        <UploadButton onUploaded={refresh} />
      </div>
      <div className="asset-library-banner">
        <div className="empty-icon">
          <Images size={24} />
        </div>
        <div>
          <strong>Good ideas start with a little inspiration.</strong>
          <p>Add images you love. Use them as references or as the artwork in your next design.</p>
        </div>
        <span>
          PNG · JPG · WEBP
          <br />
          <small>Up to 8 MB per image</small>
        </span>
      </div>
      <div className="section-heading">
        <h2>
          All assets <span className="count-chip">{data.pagination.total}</span>
        </h2>
        <div className="studio-search">
          <Search size={16} />
          <input
            aria-label="Search your library"
            placeholder="Search images, tags, collections…"
            value={search.q}
            onChange={(e) =>
              void navigate({ search: { q: e.target.value, page: 1 }, replace: true })
            }
          />
        </div>
      </div>
      {!data.data.length ? (
        <EmptyState title={search.q ? 'No matching assets' : 'Collect a little inspiration'}>
          {search.q
            ? 'Try another name, tag, or collection.'
            : 'Upload your first image. Generated artwork will also appear here automatically.'}
        </EmptyState>
      ) : (
        <div className="library-grid">
          {data.data.map((asset) => (
            <button
              type="button"
              className="library-card"
              key={asset.id}
              onClick={() => setEditing(asset)}
            >
              <div>
                <img src={mediaUrl(asset.id)} alt={asset.name} loading="lazy" />
                <span className="asset-source">
                  {asset.source === 'generated' ? 'AI artwork' : 'Uploaded'}
                </span>
              </div>
              <section>
                <strong>{asset.name}</strong>
                <small>
                  {asset.width} × {asset.height}
                  {asset.collection ? ` · ${asset.collection}` : ''}
                </small>
                {asset.tags ? (
                  <span className="asset-tags">
                    <Tag size={12} />
                    {asset.tags}
                  </span>
                ) : null}
              </section>
            </button>
          ))}
        </div>
      )}
      {data.pagination.totalPages > 1 ? (
        <div className="pagination">
          <button
            className="studio-button secondary"
            type="button"
            disabled={data.pagination.page === 1}
            onClick={() => void navigate({ search: { ...search, page: data.pagination.page - 1 } })}
          >
            Previous
          </button>
          <span>
            Page {data.pagination.page} of {data.pagination.totalPages}
          </span>
          <button
            className="studio-button secondary"
            type="button"
            disabled={data.pagination.page === data.pagination.totalPages}
            onClick={() => void navigate({ search: { ...search, page: data.pagination.page + 1 } })}
          >
            Next
          </button>
        </div>
      ) : null}
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      >
        <DialogContent className="studio-dialog">
          <DialogHeader>
            <DialogTitle>Asset details</DialogTitle>
            <DialogDescription>
              A name, collection, and tags make it easy to find again.
            </DialogDescription>
          </DialogHeader>
          {editing ? (
            <>
              <img className="asset-detail-image" src={mediaUrl(editing.id)} alt={editing.name} />
              <label className="input-label">
                Name
                <input
                  value={editing.name}
                  maxLength={160}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              <label className="input-label">
                Collection
                <input
                  value={editing.collection}
                  maxLength={80}
                  placeholder="e.g. Everyday inspiration"
                  onChange={(e) => setEditing({ ...editing, collection: e.target.value })}
                />
              </label>
              <label className="input-label">
                Tags
                <input
                  value={editing.tags}
                  maxLength={300}
                  placeholder="e.g. lifestyle, city, blue"
                  onChange={(e) => setEditing({ ...editing, tags: e.target.value })}
                />
              </label>
              <button
                type="button"
                className="studio-button primary"
                disabled={busy || !editing.name.trim()}
                onClick={() => void save()}
              >
                {busy ? 'Saving…' : 'Save details'}
              </button>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
