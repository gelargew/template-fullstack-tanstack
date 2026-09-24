import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import { ArrowUpRight, FolderOpen, Images, LogOut, Plus, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useSessionRevalidation } from '@/features/auth/use-session-revalidation'
import { authClient } from '@/lib/auth/auth-client'

export const Route = createFileRoute('/dashboard')({
  beforeLoad: ({ context, location }) => {
    if (!context.session) throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    return { session: context.session }
  },
  component: StudioLayout,
})
function StudioLayout() {
  const { session } = Route.useRouteContext()
  const revalidate = useSessionRevalidation()
  const [busy, setBusy] = useState(false)
  async function signOut() {
    setBusy(true)
    const result = await authClient.signOut()
    if (result.error) {
      toast.error(result.error.message)
      setBusy(false)
    } else await revalidate()
  }
  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <Link to="/dashboard" search={{ q: '', page: 1 }} className="studio-brand">
          <img src="/brand/bca-white.svg" alt="BCA" />
          <span>
            Creative
            <br />
            <strong>Studio</strong>
          </span>
        </Link>
        <Link to="/dashboard/create" search={{ id: undefined }} className="studio-new">
          <Plus size={19} />
          Create new
        </Link>
        <span className="nav-caption">YOUR WORKSPACE</span>
        <nav aria-label="Main navigation">
          <Link
            to="/dashboard"
            search={{ q: '', page: 1 }}
            activeOptions={{ exact: true }}
            activeProps={{ className: 'active' }}
          >
            <FolderOpen size={19} />
            Projects
          </Link>
          <Link
            to="/dashboard/assets"
            search={{ q: '', page: 1 }}
            activeProps={{ className: 'active' }}
          >
            <Images size={19} />
            Assets
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="brand-note">
            <Sparkles size={18} />
            <strong>
              A little inspiration.
              <br />A lot of possibility.
            </strong>
            <p>
              Made for your ideas.
              <br />
              Designed with BCA.
            </p>
            <span>
              CREATE WITH CONFIDENCE <ArrowUpRight size={12} />
            </span>
          </div>
          <div className="studio-account">
            <span className="account-avatar">{session.user.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{session.user.name}</strong>
              <small>Personal workspace</small>
            </div>
            <button
              type="button"
              title="Sign out"
              aria-label="Sign out"
              disabled={busy}
              onClick={() => void signOut()}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="studio-main">
        <header className="studio-topbar">
          <div>
            <span className="brand-dot" />
            BCA Creative Studio <span className="topbar-divider">/</span>
            <span className="muted">A space for your next idea</span>
          </div>
          <span className="brand-badge">
            <span />
            BCA design guide on
          </span>
        </header>
        <main id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
