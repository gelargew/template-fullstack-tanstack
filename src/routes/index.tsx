import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Layers, ShieldCheck, Sparkles } from 'lucide-react'
export const Route = createFileRoute('/')({ component: Landing })
function Landing() {
  return (
    <div className="studio-landing">
      <header>
        <Link to="/" className="studio-brand">
          <img src="/brand/bca-white.svg" alt="BCA" />
          <span>
            Creative
            <br />
            <strong>Studio</strong>
          </span>
        </Link>
        <Link to="/dashboard" search={{ q: '', page: 1 }} className="studio-button secondary">
          Open workspace
          <ArrowRight size={16} />
        </Link>
      </header>
      <main id="main-content">
        <span className="hero-pill">
          <Sparkles size={14} />A SPACE FOR YOUR NEXT IDEA
        </span>
        <h1>
          A little imagination.
          <br />
          <span>Extraordinary possibilities.</span>
        </h1>
        <p>
          Bring your ideas to life with beautifully consistent BCA visuals.
          <br />
          One simple workspace. Every size you need.
        </p>
        <Link to="/dashboard" search={{ q: '', page: 1 }} className="studio-button primary">
          Start creating
          <ArrowRight size={18} />
        </Link>
        <div className="landing-designs" aria-hidden="true">
          <div className="landing-art">
            <span>BCA</span>
            <strong>
              Make room
              <br />
              for more.
            </strong>
            <div className="art-sphere" />
          </div>
          <div className="landing-art middle">
            <span>BCA</span>
            <div className="art-sphere" />
            <strong>
              A brighter
              <br />
              everyday.
            </strong>
          </div>
          <div className="landing-art last">
            <span>BCA</span>
            <strong>
              Made for
              <br />
              possibility.
            </strong>
            <div className="art-sphere" />
          </div>
        </div>
        <div className="landing-benefits">
          <span>
            <Sparkles size={18} />
            Your idea, brought to life
          </span>
          <span>
            <Layers size={18} />
            One design, every format
          </span>
          <span>
            <ShieldCheck size={18} />
            BCA design at the heart
          </span>
        </div>
      </main>
    </div>
  )
}
