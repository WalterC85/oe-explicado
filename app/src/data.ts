import raw from './generated/data.json'

export type StageId = 'lei' | 'proposta' | 'imprensa'
export type Year = 2026 | 2027

export interface Entry {
  y: Year
  stage: StageId
  text: string
  art?: number
  doc?: 'oe2026' | 'oe2027'
  page?: number
  artTitle?: string
}

export interface Measure {
  id: string
  macro: string
  sub: string
  profiles: string[]
  title: string
  summary: string
  entries: Entry[]
  cuidado?: string
  interpretacao?: string
}

export interface Sub { id: string; pt: string }
export interface Macro { id: string; pt: string; subs: Sub[] }
export interface Labelled { id: string; pt: string; desc?: string }

export interface PairRow {
  label: string
  v2026: number
  v2027: number
  art2026: number
  art2027: number
}

interface Kpi { v2026: number; v2027: number; art2026: number; art2027: number }

export interface Site {
  lastUpdated: string
  allowIndexing: boolean
  siteUrl: string
  title: string
  description: string
  naoOficial: string
  metodologia: { title: string; text: string }[]
}

interface AppData {
  site: Site
  taxonomy: { macros: Macro[]; profiles: Labelled[]; stages: Labelled[] }
  measures: Measure[]
  foraDoOrcamento: { title: string; text: string }[]
  fontesImprensa: string[]
  mapaFonte: string
  docs: Record<'oe2026' | 'oe2027', { label: string; pdf: string }>
  charts: {
    autarquias: PairRow[]
    irs2027: { rates: number[]; art: number }
    kpis: { divida: Kpi; ivaSS: Kpi; minimo: Kpi }
  }
  counts: { artigos2026: number; artigos2027: number; alteracoes2027: number }
}

export const data = raw as unknown as AppData
export const site = data.site

export const macros = data.taxonomy.macros
export const macroById = new Map(macros.map((m) => [m.id, m]))
export const subLabel = (macroId: string, subId: string) =>
  macroById.get(macroId)?.subs.find((s) => s.id === subId)?.pt ?? subId
export const profileById = new Map(data.taxonomy.profiles.map((p) => [p.id, p]))
export const stageById = new Map(data.taxonomy.stages.map((s) => [s.id as StageId, s]))
export const STAGES: StageId[] = ['lei', 'proposta', 'imprensa']

export const pdfLink = (e: Entry) =>
  e.doc && e.page ? `${import.meta.env.BASE_URL}${data.docs[e.doc].pdf}#page=${e.page}` : undefined

const nf = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1, useGrouping: 'always' })
export const fmt = (n: number) => nf.format(n)
export const fmtEurM = (n: number) => `${nf.format(Math.round(n))} M€`
export const fmtPct = (n: number) => `${n > 0 ? '+' : ''}${nf.format(n)}%`
export const pctChange = (a: number, b: number) => ((b - a) / a) * 100
export const docLabel = (k: 'oe2026' | 'oe2027') => data.docs[k].label

/** ISO date (YYYY-MM-DD) → "2 de dezembro de 2026". Parsed as a calendar date, not UTC midnight. */
export const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, m - 1, d))
}
