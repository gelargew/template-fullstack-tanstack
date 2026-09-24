import { Check, ChevronDown, Sparkles } from 'lucide-react'
import type { ProjectSettings } from '@/db/schema/studio'
import { PURPOSES, resolvePurpose } from './purpose'

export function PurposePicker({
  brief,
  value,
  onChange,
}: {
  brief: string
  value: ProjectSettings['purpose']
  onChange: (value: ProjectSettings['purpose']) => void
}) {
  const resolved = resolvePurpose(brief, value)
  const selected = PURPOSES.find((p) => p.id === resolved)!
  return (
    <details className="purpose-picker">
      <summary>
        <Sparkles size={15} />
        <span>
          Purpose: <strong>{value === 'auto' ? 'Auto' : selected.label}</strong>
        </span>
        <ChevronDown size={14} />
      </summary>
      <div className="purpose-options">
        <button
          type="button"
          aria-pressed={value === 'auto'}
          className={`purpose-auto ${value === 'auto' ? 'selected' : ''}`}
          onClick={() => onChange('auto')}
        >
          <Sparkles size={16} />
          <span>
            <strong>Auto</strong>
            <small>Suggest a purpose from your brief. You can change it anytime.</small>
          </span>
          {value === 'auto' ? <Check size={15} /> : null}
        </button>
        {PURPOSES.map((purpose) => (
          <button
            type="button"
            key={purpose.id}
            aria-pressed={value === purpose.id}
            className={`purpose-option ${value === purpose.id ? 'selected' : ''}`}
            onClick={() => onChange(purpose.id)}
          >
            <span className={`purpose-mini purpose-mini-${purpose.id}`} aria-hidden="true">
              <i />
              <b />
              <em />
            </span>
            <strong>{purpose.label}</strong>
            <small>{purpose.description}</small>
          </button>
        ))}
      </div>
      <p className="purpose-explanation">
        {selected.description} Product names and occasions can stay in your brief.
      </p>
    </details>
  )
}

export function PurposeInterpretation({
  brief,
  value,
}: {
  brief: string
  value: ProjectSettings['purpose']
}) {
  if (!brief.trim() || value !== 'auto') return null
  return (
    <p className="purpose-interpretation">
      Suggested purpose:{' '}
      <strong>{PURPOSES.find((p) => p.id === resolvePurpose(brief, value))!.label}</strong>
      <span>Change it in Purpose if needed.</span>
    </p>
  )
}
