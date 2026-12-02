import { useCallback, useEffect, useState } from 'react'
import type { Entry, Measure, StageId, Year } from './data'

export interface Filters {
  macro: string // '' = all
  sub: string
  profile: string
  year: '' | '2026' | '2027'
  stage: '' | StageId
  q: string
}

export const EMPTY: Filters = { macro: '', sub: '', profile: '', year: '', stage: '', q: '' }
const KEYS = Object.keys(EMPTY) as (keyof Filters)[]

function readUrl(): Filters {
  const p = new URLSearchParams(window.location.search)
  const f = { ...EMPTY }
  for (const k of KEYS) {
    const v = p.get(k)
    if (v) (f as Record<string, string>)[k] = v
  }
  return f
}

/** Filter state mirrored in the query string, so a filtered view can be shared as a link. */
export function useFilters() {
  const [filters, setState] = useState<Filters>(readUrl)

  useEffect(() => {
    const p = new URLSearchParams()
    for (const k of KEYS) if (filters[k]) p.set(k, filters[k])
    const qs = p.toString()
    window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname)
  }, [filters])

  const set = useCallback((patch: Partial<Filters>) => {
    setState((f) => {
      const next = { ...f, ...patch }
      if (patch.macro !== undefined && patch.macro !== f.macro) next.sub = ''
      return next
    })
  }, [])

  return [filters, set] as const
}

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Entries of a measure that survive the year and stage filters. */
export function visibleEntries(m: Measure, f: Filters): Entry[] {
  return m.entries.filter(
    (e) => (!f.year || e.y === (Number(f.year) as Year)) && (!f.stage || e.stage === f.stage),
  )
}

/** All filters except area. Used for the per-area chart, so it shows where the other filters land. */
export function matchesExceptArea(m: Measure, f: Filters): boolean {
  // A measure tagged "todos" (prices or charges for everyone) applies to every profile.
  if (f.profile && !m.profiles.includes(f.profile) && !m.profiles.includes('todos')) return false
  if ((f.year || f.stage) && visibleEntries(m, f).length === 0) return false
  if (f.q) {
    const hay = norm([m.title, m.summary, ...m.entries.map((e) => e.text)].join(' '))
    if (!norm(f.q).split(/\s+/).every((w) => hay.includes(w))) return false
  }
  return true
}

export function matches(m: Measure, f: Filters): boolean {
  if (f.macro && m.macro !== f.macro) return false
  if (f.sub && m.sub !== f.sub) return false
  return matchesExceptArea(m, f)
}
