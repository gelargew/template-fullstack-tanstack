import { useQueryClient } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { type CreativeProject, type ProjectInput, projectInputSchema } from '@/db/schema/studio'
import { client } from '@/lib/orpc/client'
import { orpc } from '@/lib/orpc/query'

export function useProject(initial: CreativeProject) {
  const [draft, setDraft] = useState<ProjectInput>({
    name: initial.name,
    brief: initial.brief,
    settings: initial.settings,
  })
  const latest = useRef(draft)
  const version = useRef(initial.version)
  const dirty = useRef(false)
  const inFlight = useRef<Promise<void> | null>(null)
  const [status, setStatus] = useState<'saved' | 'unsaved' | 'saving' | 'error'>('saved')
  const [error, setError] = useState<Error | null>(null)
  const queryClient = useQueryClient()
  const flush = useCallback(async (): Promise<void> => {
    if (inFlight.current) {
      await inFlight.current
      if (dirty.current) return flush()
      return
    }
    if (!dirty.current) return
    const snapshot = latest.current
    const parsed = projectInputSchema.safeParse(snapshot)
    if (!parsed.success) {
      const problem = new Error(parsed.error.issues[0].message)
      setError(problem)
      setStatus('error')
      throw problem
    }
    setStatus('saving')
    const promise = (async () => {
      try {
        const saved = await client.studio.save({
          ...parsed.data,
          id: initial.id,
          version: version.current,
        })
        version.current = saved.version
        dirty.current = latest.current !== snapshot
        setStatus(dirty.current ? 'unsaved' : 'saved')
        setError(null)
        void queryClient.invalidateQueries({ queryKey: orpc.studio.list.key() })
      } catch (e) {
        const problem = e instanceof Error ? e : new Error('Could not save.')
        setError(problem)
        setStatus('error')
        throw problem
      }
    })()
    inFlight.current = promise
    try {
      await promise
    } finally {
      inFlight.current = null
    }
    if (dirty.current) return flush()
  }, [initial.id, queryClient])
  function update(next: ProjectInput) {
    latest.current = next
    dirty.current = true
    setDraft(next)
    setStatus('unsaved')
  }
  function accept(project: CreativeProject) {
    const next = { name: project.name, brief: project.brief, settings: project.settings }
    version.current = project.version
    latest.current = next
    dirty.current = false
    setDraft(next)
    setStatus('saved')
    setError(null)
  }
  useEffect(() => {
    if (status !== 'unsaved' || latest.current !== draft) return
    const timeout = setTimeout(() => {
      void flush().catch(() => {})
    }, 900)
    return () => clearTimeout(timeout)
  }, [status, draft, flush])
  useBlocker({
    shouldBlockFn: async () => {
      try {
        await flush()
        return false
      } catch {
        return true
      }
    },
    enableBeforeUnload: () => dirty.current,
  })
  return { draft, update, accept, flush, status, error, version }
}
