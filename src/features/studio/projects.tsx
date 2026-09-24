import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Copy, Ellipsis, Layers, Plus, Search, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { client } from '@/lib/orpc/client'
import { orpc } from '@/lib/orpc/query'
import { Route } from '@/routes/dashboard/index'
import { BannerPreview, EmptyState } from './shared'

export function Projects() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/dashboard/' })
  const { data } = useSuspenseQuery(orpc.studio.list.queryOptions({ input: search }))
  const queryClient = useQueryClient()
  const [deleting, setDeleting] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function remove() {
    if (!deleting) return
    setBusy(true)
    try {
      await client.studio.remove({ id: deleting })
      await queryClient.invalidateQueries({ queryKey: orpc.studio.list.key() })
      setDeleting(null)
      toast.success('Project deleted')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete.')
    } finally {
      setBusy(false)
    }
  }
  async function duplicate(id: string) {
    try {
      const p = await client.studio.duplicate({ id })
      await queryClient.invalidateQueries({ queryKey: orpc.studio.list.key() })
      await navigate({ to: '/dashboard/create', search: { id: p.id } })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not duplicate.')
    }
  }
  return (
    <div className="studio-page">
      <div className="page-eyebrow">IMAGINE. CREATE. MAKE IT YOURS.</div>
      <div className="page-heading">
        <div>
          <h1>
            Your next great idea
            <br />
            starts here<span className="blue-period">.</span>
          </h1>
          <p>Bring it to life in every size. Always unmistakably BCA.</p>
        </div>
        <Link to="/dashboard/create" search={{ id: undefined }} className="studio-button primary">
          <Plus size={17} />
          Create a project
        </Link>
      </div>
      <Link to="/dashboard/create" search={{ id: undefined }} className="create-hero">
        <div>
          <span className="hero-pill">
            <Sparkles size={13} />
            YOUR IDEAS, BEAUTIFULLY REALIZED
          </span>
          <h2>
            One idea.
            <br />
            Endless possibilities.
          </h2>
          <p>
            Start with a few words. Add a little inspiration.
            <br />
            Let’s make something worth seeing.
          </p>
          <span className="hero-link">
            Start creating <ArrowRight size={17} />
          </span>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-orbit" />
          <div className="mini-creative wide">
            <span>BCA</span>
            <strong>
              Room for
              <br />
              possibility.
            </strong>
            <div className="art-sphere" />
          </div>
          <div className="mini-creative tall">
            <span>BCA</span>
            <div className="art-sphere" />
            <strong>
              A brighter
              <br />
              everyday.
            </strong>
          </div>
          <div className="hero-format">
            <Layers size={15} />
            Every size. One vision.
          </div>
        </div>
      </Link>
      <div className="section-heading">
        <div>
          <h2>
            Your projects <span className="count-chip">{data.pagination.total}</span>
          </h2>
          <p>Pick up where inspiration left off.</p>
        </div>
        <div className="studio-search">
          <Search size={16} />
          <input
            aria-label="Search projects"
            value={search.q}
            placeholder="Search projects…"
            onChange={(e) =>
              void navigate({ search: { q: e.target.value, page: 1 }, replace: true })
            }
          />
        </div>
      </div>
      {!data.data.length ? (
        <div className="projects-empty">
          <EmptyState title={search.q ? 'No matching projects' : 'A fresh canvas, just for you'}>
            {search.q
              ? 'Try a different search.'
              : 'Your saved designs will live here. Create your first project to get started.'}
          </EmptyState>
          {!search.q ? (
            <Link
              to="/dashboard/create"
              search={{ id: undefined }}
              className="studio-button secondary"
            >
              <Plus size={16} />
              Create your first project
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="project-grid">
          {data.data.map((p) => (
            <article className="project-card" key={p.id}>
              <Link to="/dashboard/create" search={{ id: p.id }} className="project-cover">
                <BannerPreview
                  size={{ width: 1200, height: 800 }}
                  composition={p.settings.composition}
                  artworkId={p.settings.artworkId}
                />
                <span className="project-size-count">
                  <Layers size={12} />
                  {p.settings.sizes.length} sizes
                </span>
              </Link>
              <div className="project-card-info">
                <Link to="/dashboard/create" search={{ id: p.id }}>
                  <h3>{p.name}</h3>
                  <p>
                    {p.updatedAt.toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      timeZone: 'Asia/Jakarta',
                    })}
                    <span>·</span>
                    {p.settings.artworkId ? 'Ready to create' : 'Draft'}
                  </p>
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Options for ${p.name}`}
                    >
                      <Ellipsis size={20} />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => void duplicate(p.id)}>
                      <Copy size={15} />
                      Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onClick={() => setDeleting(p.id)}>
                      <Trash2 size={15} />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </article>
          ))}
        </div>
      )}
      {data.pagination.totalPages > 1 ? (
        <div className="pagination">
          <button
            type="button"
            className="studio-button secondary"
            disabled={data.pagination.page === 1}
            onClick={() => void navigate({ search: { ...search, page: data.pagination.page - 1 } })}
          >
            Previous
          </button>
          <span>
            Page {data.pagination.page} of {data.pagination.totalPages}
          </span>
          <button
            type="button"
            className="studio-button secondary"
            disabled={data.pagination.page >= data.pagination.totalPages}
            onClick={() => void navigate({ search: { ...search, page: data.pagination.page + 1 } })}
          >
            Next
          </button>
        </div>
      ) : null}
      <Dialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleting(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this project?</DialogTitle>
            <DialogDescription>
              This removes the project and its versions. Images remain in your asset library.
            </DialogDescription>
          </DialogHeader>
          <div className="button-row">
            <button
              type="button"
              className="studio-button secondary"
              onClick={() => setDeleting(null)}
            >
              Keep project
            </button>
            <button
              type="button"
              className="studio-button danger"
              disabled={busy}
              onClick={() => void remove()}
            >
              {busy ? 'Deleting…' : 'Delete project'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
