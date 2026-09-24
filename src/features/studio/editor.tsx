import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Expand,
  History,
  ImagePlus,
  Layers,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  WandSparkles,
  X,
} from 'lucide-react'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  type BannerSize,
  type Composition,
  type CreativeProject,
  defaultSettings,
  type ProjectSettings,
  projectInputSchema,
  sizeSchema,
} from '@/db/schema/studio'
import { client } from '@/lib/orpc/client'
import { orpc } from '@/lib/orpc/query'
import { Route } from '@/routes/dashboard/create'
import { compositionMetrics, mediaUrl, SIZE_PRESETS, sizeKey } from './design'
import { resolveSettings } from './purpose'
import { PurposeInterpretation, PurposePicker } from './purpose-picker'
import { AssetPicker, BannerPreview, ErrorNotice, ReferenceStrip, Spinner } from './shared'
import { useProject } from './use-project'

export function CreatePage() {
  const { id } = Route.useSearch()
  const { data: capabilities } = useSuspenseQuery(orpc.studio.capabilities.queryOptions())
  return id ? (
    <SavedEditor key={id} id={id} ai={capabilities.ai} />
  ) : (
    <NewProject ai={capabilities.ai} />
  )
}
function SizeSelector({
  sizes,
  onChange,
}: {
  sizes: BannerSize[]
  onChange: (sizes: BannerSize[]) => void
}) {
  const [custom, setCustom] = useState(false)
  const [width, setWidth] = useState('1200'),
    [height, setHeight] = useState('600')
  function toggle(size: BannerSize) {
    const exists = sizes.some((s) => sizeKey(s) === sizeKey(size))
    if (exists && sizes.length === 1) {
      toast.error('Keep at least one output size.')
      return
    }
    if (!exists && sizes.length >= 8) {
      toast.error('Choose up to 8 sizes.')
      return
    }
    onChange(
      exists
        ? sizes.filter((s) => sizeKey(s) !== sizeKey(size))
        : [...sizes, { width: size.width, height: size.height }],
    )
  }
  function addCustom() {
    const parsed = sizeSchema.safeParse({ width: Number(width), height: Number(height) })
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message)
      return
    }
    if (sizes.some((s) => sizeKey(s) === sizeKey(parsed.data))) {
      toast.error('This size is already selected.')
      return
    }
    toggle(parsed.data)
    setCustom(false)
  }
  return (
    <>
      <div className="size-grid">
        {SIZE_PRESETS.map((s) => (
          <button
            type="button"
            key={sizeKey(s)}
            className={`size-option ${sizes.some((size) => sizeKey(s) === sizeKey(size)) ? 'selected' : ''}`}
            onClick={() => toggle(s)}
          >
            <span
              className="size-symbol"
              style={{
                aspectRatio: `${s.width}/${s.height}`,
                width: s.width >= s.height ? 25 : undefined,
                height: s.width < s.height ? 25 : undefined,
              }}
            />
            <span>
              <strong>{s.label}</strong>
              <small>
                {s.width} × {s.height}
              </small>
            </span>
            {sizes.some((size) => sizeKey(s) === sizeKey(size)) ? <Check size={13} /> : null}
          </button>
        ))}
      </div>
      {sizes
        .filter((s) => !SIZE_PRESETS.some((p) => sizeKey(p) === sizeKey(s)))
        .map((s) => (
          <button
            type="button"
            className="custom-size-chip"
            key={sizeKey(s)}
            onClick={() => toggle(s)}
          >
            {s.width} × {s.height}
            <X size={12} />
          </button>
        ))}
      {custom ? (
        <div className="custom-size-row">
          <input
            aria-label="Custom width"
            type="number"
            min={240}
            max={4096}
            value={width}
            onChange={(e) => setWidth(e.target.value)}
          />
          <span>×</span>
          <input
            aria-label="Custom height"
            type="number"
            min={240}
            max={4096}
            value={height}
            onChange={(e) => setHeight(e.target.value)}
          />
          <button
            type="button"
            className="icon-button"
            aria-label="Add custom size"
            onClick={addCustom}
          >
            <Check size={18} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Cancel custom size"
            onClick={() => setCustom(false)}
          >
            <X size={18} />
          </button>
        </div>
      ) : (
        <button type="button" className="text-button" onClick={() => setCustom(true)}>
          <Plus size={14} />
          Custom size
        </button>
      )}
    </>
  )
}
function NewProject({ ai }: { ai: boolean }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [brief, setBrief] = useState('')
  const [settings, setSettings] = useState<ProjectSettings>(defaultSettings)
  const [picker, setPicker] = useState(false)
  const [busy, setBusy] = useState(false)
  async function create(generate: boolean) {
    setBusy(true)
    try {
      const name = brief.trim().split('\n')[0].slice(0, 65) || 'Untitled project'
      const project = await client.studio.create(
        projectInputSchema.parse({ name, brief, settings: resolveSettings(brief, settings) }),
      )
      await queryClient.invalidateQueries({ queryKey: orpc.studio.list.key() })
      await navigate({ to: '/dashboard/create', search: { id: project.id } })
      if (generate) {
        await client.studio.generate({
          id: project.id,
          requestId: crypto.randomUUID(),
          instruction: '',
        })
        await queryClient.invalidateQueries({ queryKey: orpc.studio.get.key() })
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not create project.')
      setBusy(false)
    }
  }
  return (
    <div className="studio-page new-project-page">
      <Link to="/dashboard" search={{ q: '', page: 1 }} className="back-link">
        <ArrowLeft size={15} />
        All projects
      </Link>
      <div className="new-project-intro">
        <div className="sparkle-tile">
          <Sparkles size={24} />
        </div>
        <div className="page-eyebrow">FROM A LITTLE IDEA TO SOMETHING GREAT</div>
        <h1>What will you create?</h1>
        <p>Tell us what you have in mind. We’ll bring the BCA touch.</p>
      </div>
      <div className="brief-card">
        <label htmlFor="new-brief" className="field-title">
          Your idea
        </label>
        <textarea
          id="new-brief"
          className="new-brief"
          maxLength={4000}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder="Buat banner promo QRIS myBCA untuk Ramadan, dengan suasana hangat dan modern…"
        />
        <PurposePicker
          brief={brief}
          value={settings.purpose}
          onChange={(purpose) => setSettings({ ...settings, purpose })}
        />
        <PurposeInterpretation brief={brief} value={settings.purpose} />
        <details className="crop-details">
          <summary>
            Banner text <span className="optional-label">Optional</span>
            <ChevronDown size={14} />
          </summary>
          <label className="input-label">
            Headline
            <input
              maxLength={160}
              value={settings.composition.headline}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  composition: { ...settings.composition, headline: e.target.value },
                })
              }
              placeholder="Exact words to appear on your banner"
            />
          </label>
          <label className="input-label">
            Offer or key highlight
            <input
              maxLength={40}
              value={settings.composition.offer ?? ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  composition: { ...settings.composition, offer: e.target.value },
                })
              }
              placeholder="e.g. Cashback 20% — use your confirmed offer"
            />
          </label>
          <label className="input-label">
            Dates and essential details
            <input
              maxLength={160}
              value={settings.composition.details ?? ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  composition: { ...settings.composition, details: e.target.value },
                })
              }
              placeholder="Enter confirmed dates, location, or eligibility"
            />
          </label>
          <p className="setup-note">
            Text stays editable. Offer amounts and dates are only included when you supply them.
          </p>
        </details>
        <div className="brief-footer">
          <button className="studio-button secondary" type="button" onClick={() => setPicker(true)}>
            <ImagePlus size={16} />
            Add references<span className="optional-label">Optional</span>
          </button>
          <span>{brief.length}/4000</span>
        </div>
        <ReferenceStrip
          ids={settings.referenceIds}
          onRemove={(id) =>
            setSettings({
              ...settings,
              referenceIds: settings.referenceIds.filter((i) => i !== id),
            })
          }
        />
        <div className="brief-divider" />
        <div className="field-heading">
          <label className="field-title" htmlFor="new-brief">
            Make room for every format
          </label>
          <span>{settings.sizes.length} selected</span>
        </div>
        <SizeSelector
          sizes={settings.sizes}
          onChange={(sizes) => setSettings({ ...settings, sizes })}
        />
        <div className="brief-divider" />
        <div className="new-project-actions">
          <span className="guide-hint">
            <ShieldCheck size={17} />
            BCA design guide included
          </span>
          <div className="button-row">
            <button
              type="button"
              className="studio-button secondary"
              disabled={busy}
              onClick={() => void create(false)}
            >
              Start with a canvas
            </button>
            {ai ? (
              <button
                type="button"
                className="studio-button primary"
                disabled={busy || !brief.trim()}
                onClick={() => void create(true)}
              >
                {busy ? <Spinner /> : <Sparkles size={17} />}Generate design
                <ArrowRight size={16} />
              </button>
            ) : null}
          </div>
        </div>
        {!ai ? (
          <p className="setup-note">
            Start with your own artwork. AI generation becomes available when your workspace’s
            OpenAI connection is configured.
          </p>
        ) : null}
      </div>
      <div className="inspiration-prompts">
        <span>A LITTLE INSPIRATION</span>
        {[
          'Promo QRIS myBCA untuk momen Ramadan',
          'Kenalkan kemudahan fitur myBCA',
          'Edukasi agar nasabah mengenali penipuan',
        ].map((text) => (
          <button type="button" key={text} onClick={() => setBrief(text)}>
            {text}
            <ArrowUpRightIcon />
          </button>
        ))}
      </div>
      <AssetPicker
        open={picker}
        onOpenChange={setPicker}
        selected={settings.referenceIds}
        onSelect={(referenceIds) => setSettings({ ...settings, referenceIds })}
      />
    </div>
  )
}
function ArrowUpRightIcon() {
  return <ArrowRight size={13} style={{ rotate: '-45deg' }} />
}

function SavedEditor({ id, ai }: { id: string; ai: boolean }) {
  const query = useQuery({
    ...orpc.studio.get.queryOptions({ input: { id } }),
    refetchInterval: 3000,
  })
  if (query.error)
    return (
      <div className="studio-page">
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      </div>
    )
  if (!query.data)
    return (
      <div className="studio-page">
        <Spinner />
      </div>
    )
  return (
    <Editor
      initial={query.data.project}
      data={query.data}
      reload={async () => {
        const result = await query.refetch()
        return result.data?.project
      }}
      ai={ai}
    />
  )
}
type ProjectData = Awaited<ReturnType<typeof client.studio.get>>
function Editor({
  initial,
  data,
  reload,
  ai,
}: {
  initial: CreativeProject
  data: ProjectData
  reload: () => Promise<CreativeProject | undefined>
  ai: boolean
}) {
  const { draft, update, accept, flush, status, error, version } = useProject(initial)
  const [active, setActive] = useState(sizeKey(initial.settings.sizes[0]))
  const [picker, setPicker] = useState<'references' | 'artwork' | null>(null)
  const [busy, setBusy] = useState(false)
  const [instruction, setInstruction] = useState('')
  const [history, setHistory] = useState(false)
  const [review, setReview] = useState(false)
  const [format, setFormat] = useState<'png' | 'jpg'>('png')
  const [exporting, setExporting] = useState(false)
  const [exportSizes, setExportSizes] = useState<string[]>([])
  const [fullscreen, setFullscreen] = useState(false)
  const queryClient = useQueryClient()
  const syncRef = useRef(accept)
  syncRef.current = accept
  useEffect(() => {
    if (data.project.version > version.current && status === 'saved') syncRef.current(data.project)
  }, [data.project, status, version])
  const running = busy || data.jobs.some((j) => j.status === 'running')
  const settings = resolveSettings(draft.brief, draft.settings)
  const size = settings.sizes.find((s) => sizeKey(s) === active) ?? settings.sizes[0]
  const key = sizeKey(size)
  const localComposition = settings.overrides[key]
  const composition = localComposition ?? settings.composition
  const issues = compositionMetrics(size, composition).issues
  const failures = data.jobs.slice(0, 1).filter((j) => j.status === 'failed')
  function changeSettings(next: ProjectSettings) {
    update({ ...draft, settings: next })
  }
  function changeComposition(next: Composition) {
    changeSettings(
      localComposition
        ? { ...settings, overrides: { ...settings.overrides, [key]: next } }
        : { ...settings, composition: next },
    )
  }
  async function generate(refinement: string) {
    setBusy(true)
    try {
      await flush()
      await client.studio.generate({
        id: initial.id,
        requestId: crypto.randomUUID(),
        instruction: refinement,
      })
      const p = await reload()
      if (p) accept(p)
      setInstruction('')
      await queryClient.invalidateQueries({ queryKey: orpc.studio.assets.key() })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Generation failed.')
    } finally {
      setBusy(false)
    }
  }
  async function checkpoint() {
    try {
      await flush()
      await client.studio.checkpoint({ id: initial.id })
      await reload()
      toast.success('Version saved')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save version.')
    }
  }
  async function restore(versionId: string) {
    setBusy(true)
    try {
      await flush()
      const p = await client.studio.restore({ id: initial.id, versionId, version: version.current })
      accept(p)
      await reload()
      setHistory(false)
      toast.success('Version restored')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not restore.')
    } finally {
      setBusy(false)
    }
  }
  async function download() {
    setExporting(true)
    try {
      await flush()
      const result = await client.studio.export({ id: initial.id, sizes: exportSizes, format })
      let blob: Blob
      if (result.url) {
        const response = await fetch(result.url)
        if (!response.ok) throw new Error('Could not download the exported file. Please retry.')
        blob = await response.blob()
      } else {
        const bytes = Uint8Array.from(atob(result.data), (c) => c.charCodeAt(0))
        blob = new Blob([bytes], { type: result.mime })
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = result.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      toast.success('Your download is ready')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not export.')
    } finally {
      setExporting(false)
    }
  }
  return (
    <div className="editor-page">
      <div className="editor-heading">
        <div className="editor-title">
          <Link
            to="/dashboard"
            search={{ q: '', page: 1 }}
            className="icon-button"
            aria-label="Back to projects"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <input
              aria-label="Project name"
              value={draft.name}
              maxLength={100}
              disabled={running}
              onChange={(e) => update({ ...draft, name: e.target.value })}
            />
            <output className={`save-state ${status === 'error' ? 'save-error' : ''}`}>
              {status === 'saving' ? <Spinner /> : status === 'saved' ? <Check size={12} /> : null}
              {status === 'saved'
                ? 'All changes saved'
                : status === 'saving'
                  ? 'Saving…'
                  : status === 'error'
                    ? 'Not saved'
                    : 'Unsaved changes'}
            </output>
          </div>
        </div>
        <div className="button-row">
          <button
            type="button"
            className="studio-button secondary"
            onClick={() => setHistory(true)}
          >
            <History size={16} />
            <span className="hide-small">Versions</span>
          </button>
          <button
            type="button"
            className="studio-button primary"
            disabled={running}
            onClick={() => {
              setExportSizes(settings.sizes.map(sizeKey))
              setReview(true)
            }}
          >
            <ArrowDownToLine size={16} />
            Review & export
          </button>
        </div>
      </div>
      {error ? <ErrorNotice error={error} retry={() => void flush().catch(() => {})} /> : null}
      <div className="editor-stepbar">
        <span className="complete">
          <Check size={12} />
          Describe
        </span>
        <i />
        <span className="current">
          <span>2</span>Create & adjust
        </span>
        <i />
        <button
          type="button"
          onClick={() => {
            setExportSizes(settings.sizes.map(sizeKey))
            setReview(true)
          }}
        >
          <span>3</span>Review & export
        </button>
      </div>
      <div className="editor-workspace">
        <aside className="editor-controls">
          <fieldset disabled={running}>
            <div className="control-section">
              <div className="field-heading">
                <label htmlFor="project-brief" className="field-title">
                  <Sparkles size={15} />
                  Your idea
                </label>
                <span>BRIEF</span>
              </div>
              <textarea
                id="project-brief"
                value={draft.brief}
                maxLength={4000}
                rows={5}
                placeholder="Describe what you want to create…"
                onChange={(e) => update({ ...draft, brief: e.target.value })}
              />
              <PurposePicker
                brief={draft.brief}
                value={settings.purpose}
                onChange={(purpose) => changeSettings({ ...settings, purpose })}
              />
              <PurposeInterpretation brief={draft.brief} value={settings.purpose} />
              <button
                className="reference-add"
                type="button"
                onClick={() => setPicker('references')}
              >
                <ImagePlus size={18} />
                <span>
                  Add references<small>Images that inspire your idea</small>
                </span>
                <Plus size={15} />
              </button>
              <ReferenceStrip
                ids={settings.referenceIds}
                onRemove={(id) =>
                  changeSettings({
                    ...settings,
                    referenceIds: settings.referenceIds.filter((i) => i !== id),
                  })
                }
              />
              {ai ? (
                <button
                  type="button"
                  className="studio-button primary full"
                  disabled={!draft.brief.trim()}
                  onClick={() => void generate('')}
                >
                  <Sparkles size={16} />
                  {settings.artworkId ? 'Generate another direction' : 'Generate artwork'}
                </button>
              ) : (
                <p className="setup-note">
                  AI isn’t connected yet. Choose your own artwork to start designing.
                </p>
              )}
              <button
                type="button"
                className="text-button centered"
                onClick={() => setPicker('artwork')}
              >
                <ImagePlus size={14} />
                {settings.artworkId ? 'Replace artwork' : 'Use your own artwork'}
              </button>
            </div>
            <div className="control-section">
              <div className="field-heading">
                <span className="field-title">
                  <SlidersHorizontal size={15} />
                  Make it yours
                </span>
              </div>
              <div className="scope-toggle">
                <button
                  type="button"
                  className={!localComposition ? 'active' : ''}
                  onClick={() => {
                    const overrides = { ...settings.overrides }
                    delete overrides[key]
                    changeSettings({ ...settings, overrides })
                  }}
                >
                  All sizes
                </button>
                <button
                  type="button"
                  className={localComposition ? 'active' : ''}
                  onClick={() =>
                    changeSettings({
                      ...settings,
                      overrides: { ...settings.overrides, [key]: { ...composition } },
                    })
                  }
                >
                  This size
                </button>
              </div>
              <label className="input-label">
                Headline
                <input
                  value={composition.headline}
                  maxLength={160}
                  placeholder="Your headline, exactly as you want it"
                  onChange={(e) => changeComposition({ ...composition, headline: e.target.value })}
                />
              </label>
              <label className="input-label">
                {composition.purpose === 'promo' ? 'Offer amount or highlight' : 'Key highlight'}
                <input
                  maxLength={40}
                  value={composition.offer ?? ''}
                  placeholder={
                    composition.purpose === 'promo'
                      ? 'e.g. Cashback 20%'
                      : 'Optional short highlight'
                  }
                  onChange={(e) => changeComposition({ ...composition, offer: e.target.value })}
                />
              </label>
              <label className="input-label">
                Dates and essential details
                <textarea
                  rows={2}
                  maxLength={160}
                  value={composition.details ?? ''}
                  placeholder="Confirmed period, location, or eligibility"
                  onChange={(e) => changeComposition({ ...composition, details: e.target.value })}
                />
              </label>
              <label className="input-label">
                Supporting text
                <textarea
                  rows={2}
                  value={composition.subtitle}
                  maxLength={240}
                  placeholder="A little more to say?"
                  onChange={(e) => changeComposition({ ...composition, subtitle: e.target.value })}
                />
              </label>
              <label className="input-label">
                Call to action
                <input
                  value={composition.cta}
                  maxLength={40}
                  placeholder="e.g. Temukan lebih banyak"
                  onChange={(e) => changeComposition({ ...composition, cta: e.target.value })}
                />
              </label>
              <div className="two-fields">
                <label className="input-label">
                  Layout
                  <select
                    value={composition.layout}
                    onChange={(e) =>
                      changeComposition({
                        ...composition,
                        layout: e.target.value as Composition['layout'],
                      })
                    }
                  >
                    <option value="auto">Auto layout</option>
                    <option value="left">Text on left</option>
                    <option value="bottom">Text at bottom</option>
                  </select>
                </label>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={composition.showLogo}
                    onChange={(e) =>
                      changeComposition({ ...composition, showLogo: e.target.checked })
                    }
                  />
                  BCA logo
                </label>
              </div>
              <details className="crop-details">
                <summary>
                  Adjust image position
                  <ChevronDown size={14} />
                </summary>
                <label className="input-label">
                  Horizontal position
                  <input
                    aria-label="Horizontal crop"
                    type="range"
                    min="0"
                    max="100"
                    value={composition.focalX}
                    onChange={(e) =>
                      changeComposition({ ...composition, focalX: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="input-label">
                  Vertical position
                  <input
                    aria-label="Vertical crop"
                    type="range"
                    min="0"
                    max="100"
                    value={composition.focalY}
                    onChange={(e) =>
                      changeComposition({ ...composition, focalY: Number(e.target.value) })
                    }
                  />
                </label>
              </details>
            </div>
            <div className="control-section">
              <div className="field-heading">
                <span className="field-title">
                  <Layers size={15} />
                  Output sizes
                </span>
                <span>{settings.sizes.length} selected</span>
              </div>
              <SizeSelector
                sizes={settings.sizes}
                onChange={(sizes) => changeSettings({ ...settings, sizes })}
              />
            </div>
          </fieldset>
        </aside>
        <section className="editor-stage" aria-label="Design canvas">
          <div className="canvas-toolbar">
            <span>
              <span className="canvas-dot" />
              {size.width} × {size.height}
              <span className="muted">px</span>
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label="Expand preview"
              onClick={() => setFullscreen(true)}
            >
              <Expand size={17} />
            </button>
          </div>
          <div className="canvas-area">
            <div
              className="canvas-frame"
              style={
                {
                  aspectRatio: `${size.width}/${size.height}`,
                  '--banner-ratio': size.width / size.height,
                } as CSSProperties
              }
            >
              <BannerPreview size={size} composition={composition} artworkId={settings.artworkId} />
              {running ? (
                <div className="generation-overlay">
                  <div className="generation-orb">
                    <Sparkles size={29} />
                  </div>
                  <strong>Bringing your idea to life</strong>
                  <p>
                    Good things take a little imagination.
                    <br />
                    You can return to this project while we work.
                  </p>
                  <Spinner />
                </div>
              ) : null}
            </div>
            {!settings.artworkId && !running ? (
              <span className="canvas-caption">
                Your canvas is ready. Generate a visual or add your own artwork.
              </span>
            ) : null}
          </div>
          {issues.length ? (
            <div className="studio-notice error">{issues.join(' ')}</div>
          ) : (
            <div className="canvas-checks">
              <ShieldCheck size={14} />
              BCA design guide<span>·</span>Exact output dimensions<span>·</span>Editable copy
            </div>
          )}
          {failures.length && !running ? (
            <div className="studio-notice error">
              <span>{failures[0].error}</span>
              {ai ? (
                <button type="button" onClick={() => void generate(failures[0].instruction)}>
                  Retry
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="size-filmstrip">
            {settings.sizes.map((s) => (
              <button
                type="button"
                className={`size-thumbnail ${sizeKey(s) === key ? 'active' : ''}`}
                key={sizeKey(s)}
                onClick={() => setActive(sizeKey(s))}
              >
                <span className="thumbnail-art">
                  <BannerPreview
                    size={s}
                    composition={settings.overrides[sizeKey(s)] ?? settings.composition}
                    artworkId={settings.artworkId}
                  />
                </span>
                <strong>
                  {s.width} × {s.height}
                </strong>
                <small>{settings.overrides[sizeKey(s)] ? 'Customized' : 'Auto layout'}</small>
              </button>
            ))}
          </div>
          {ai && settings.artworkId ? (
            <form
              className="refine-bar"
              onSubmit={(e) => {
                e.preventDefault()
                if (instruction.trim()) void generate(instruction)
              }}
            >
              <WandSparkles size={19} />
              <input
                aria-label="Refine artwork"
                disabled={running}
                maxLength={2000}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Make the background lighter, add a little warmth…"
              />
              <button
                type="submit"
                className="studio-button primary"
                disabled={running || !instruction.trim()}
              >
                {running ? <Spinner /> : <ArrowRight size={17} />}
                <span className="hide-small">Refine</span>
              </button>
            </form>
          ) : null}
          {data.jobs.some((j) => j.assetId) ? (
            <div className="directions-strip">
              <span>YOUR DIRECTIONS</span>
              {data.jobs
                .filter((j) => j.assetId)
                .map((j) => (
                  <button
                    type="button"
                    key={j.id}
                    disabled={running}
                    className={j.assetId === settings.artworkId ? 'active' : ''}
                    onClick={() => changeSettings({ ...settings, artworkId: j.assetId })}
                    title="Use this direction"
                  >
                    <img src={mediaUrl(j.assetId!)} alt="Generated direction" />
                  </button>
                ))}
            </div>
          ) : null}
        </section>
      </div>
      <AssetPicker
        open={picker !== null}
        onOpenChange={(open) => {
          if (!open) setPicker(null)
        }}
        single={picker === 'artwork'}
        selected={
          picker === 'artwork'
            ? settings.artworkId
              ? [settings.artworkId]
              : []
            : settings.referenceIds
        }
        onSelect={(ids) =>
          changeSettings(
            picker === 'artwork'
              ? { ...settings, artworkId: ids[0] ?? null }
              : { ...settings, referenceIds: ids },
          )
        }
      />
      <Dialog open={history} onOpenChange={setHistory}>
        <DialogContent className="studio-dialog">
          <DialogHeader>
            <DialogTitle>Room to explore</DialogTitle>
            <DialogDescription>
              Save a version before trying something new. Restoring keeps a copy of your current
              design.
            </DialogDescription>
          </DialogHeader>
          <button
            type="button"
            className="studio-button primary"
            disabled={running}
            onClick={() => void checkpoint()}
          >
            <Plus size={16} />
            Save current version
          </button>
          <div className="versions-list">
            {data.versions.length ? (
              data.versions.map((v) => (
                <div key={v.id}>
                  <History size={16} />
                  <span>
                    <strong>{v.label}</strong>
                    <small>{v.createdAt.toLocaleString()}</small>
                  </span>
                  <button
                    type="button"
                    className="studio-button secondary"
                    disabled={running}
                    onClick={() => void restore(v.id)}
                  >
                    <RotateCcw size={14} />
                    Restore
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">
                Your saved versions and generated directions will appear here.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={review} onOpenChange={setReview}>
        <DialogContent className="studio-dialog review-dialog sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>Ready for every format</DialogTitle>
            <DialogDescription>
              Review each crop and your copy. Choose the sizes you want to take with you.
            </DialogDescription>
          </DialogHeader>
          <div className="review-grid">
            {settings.sizes.map((s) => {
              const c = settings.overrides[sizeKey(s)] ?? settings.composition
              const warnings = compositionMetrics(s, c).issues
              return (
                <label className="review-card" key={sizeKey(s)}>
                  <div className="review-art">
                    <BannerPreview size={s} composition={c} artworkId={settings.artworkId} />
                  </div>
                  <span>
                    <input
                      type="checkbox"
                      checked={exportSizes.includes(sizeKey(s))}
                      onChange={(e) =>
                        setExportSizes(
                          e.target.checked
                            ? [...exportSizes, sizeKey(s)]
                            : exportSizes.filter((i) => i !== sizeKey(s)),
                        )
                      }
                    />
                    <strong>
                      {s.width} × {s.height}
                    </strong>
                    {warnings.length ? (
                      <small className="save-error">Needs shorter copy</small>
                    ) : (
                      <Check size={14} />
                    )}
                  </span>
                </label>
              )
            })}
          </div>
          <div className="export-footer">
            <label className="input-label">
              Format
              <select value={format} onChange={(e) => setFormat(e.target.value as 'png' | 'jpg')}>
                <option value="png">PNG · Lossless</option>
                <option value="jpg">JPG · Smaller file</option>
              </select>
            </label>
            <button
              type="button"
              className="studio-button primary"
              disabled={exporting || !exportSizes.length || running}
              onClick={() => void download()}
            >
              {exporting ? <Spinner /> : <ArrowDownToLine size={17} />}
              {exporting
                ? 'Preparing files…'
                : exportSizes.length > 1
                  ? `Download ${exportSizes.length} sizes as ZIP`
                  : 'Download image'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={fullscreen} onOpenChange={setFullscreen}>
        <DialogContent className="studio-dialog sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>Design preview</DialogTitle>
            <DialogDescription>
              {size.width} × {size.height} pixels
            </DialogDescription>
          </DialogHeader>
          <div className="fullscreen-art">
            <BannerPreview size={size} composition={composition} artworkId={settings.artworkId} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
