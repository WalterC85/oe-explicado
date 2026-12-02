import { useState } from 'react'
import { pdfLink, profileById, STAGES, stageById, subLabel, type Entry, type Macro, type Measure, type Year } from '../data'
import { visibleEntries, type Filters } from '../filters'
import { Info } from './Info'
import { StageBadge } from './StageBadge'

const docName = (e: Entry) => (e.doc === 'oe2026' ? 'Lei 2026' : 'Proposta 2027')

function SourceLink({ e }: { e: Entry }) {
  const href = pdfLink(e)
  if (href)
    return (
      <a className="src-link" href={href} target="_blank" rel="noreferrer" onClick={(ev) => ev.stopPropagation()}
        title={`${docName(e)}, art. ${e.art}: ${e.artTitle} (p. ${e.page})`}>
        art. {e.art} ↗
      </a>
    )
  if (e.stage === 'imprensa')
    return <a className="src-link" href="#fontes" onClick={(ev) => ev.stopPropagation()} title="Ver fontes de imprensa">imprensa ↓</a>
  return null
}

/** One year's cell: every stage pill for that year, then the most recent entry's text (clamped). */
function YearCell({ entries, year }: { entries: Entry[]; year: Year }) {
  const es = entries.filter((e) => e.y === year)
  if (!es.length) return <div className="mcell mcell-year is-empty" role="cell" data-label={String(year)}>—</div>
  const last = es[es.length - 1]
  return (
    <div className="mcell mcell-year" role="cell" data-label={String(year)}>
      <div className="pills">{es.map((e, i) => <StageBadge key={i} stage={e.stage} />)}</div>
      <p className="clamp">{last.text}</p>
      <div className="links">{es.map((e, i) => <SourceLink key={i} e={e} />)}</div>
    </div>
  )
}

function Detail({ m, entries }: { m: Measure; entries: Entry[] }) {
  return (
    <div className="mdetail">
      <p className="mdetail-summary">{m.summary}</p>
      <ul className="mdetail-entries">
        {entries.map((e, i) => (
          <li key={i}>
            <span className="entry-year">{e.y}</span>
            <StageBadge stage={e.stage} />
            <span className="mdetail-text">{e.text}</span>
            <SourceLink e={e} />
          </li>
        ))}
      </ul>
      <div className="mdetail-foot">
        {m.cuidado && <span className="note-tag note-caution">⚠ Atenção <Info label="Nota importante">{m.cuidado}</Info></span>}
        {m.interpretacao && (
          <span className="note-tag note-interp">Interpretação <Info label="Interpretação">{m.interpretacao} (Explicação nossa, não é texto da lei.)</Info></span>
        )}
        {m.profiles.map((p) => <span key={p} className="profile">{profileById.get(p)?.pt}</span>)}
      </div>
    </div>
  )
}

export function MeasureTable({ macro, measures, filters }: { macro: Macro; measures: Measure[]; filters: Filters }) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const subOrder = new Map(macro.subs.map((s, i) => [s.id, i]))
  const rows = [...measures].sort((a, b) => (subOrder.get(a.sub) ?? 0) - (subOrder.get(b.sub) ?? 0))
  const years: Year[] = filters.year ? [Number(filters.year) as Year] : [2026, 2027]
  const stageCount = (st: string) => rows.filter((m) => visibleEntries(m, filters).some((e) => e.stage === st)).length

  return (
    <section className="card mpanel" aria-labelledby={`p-${macro.id}`}>
      <header className="mpanel-head">
        <div>
          <h2 id={`p-${macro.id}`}>{macro.pt}</h2>
          <p className="mpanel-sub"><strong>{rows.length} {rows.length === 1 ? 'medida' : 'medidas'}</strong> · clique numa linha para ver detalhes</p>
        </div>
        <div className="mpanel-stats">
          {STAGES.map((s) => (
            <div key={s} className="stat"><span className="stat-n">{stageCount(s)}</span><span className="stat-l">{stageById.get(s)?.pt}</span></div>
          ))}
        </div>
      </header>

      <div className={`mtable years-${years.length}`} role="table" aria-label={`Medidas: ${macro.pt}`}>
        <div className="mrow mrow-head" role="row">
          <div role="columnheader">Medida</div>
          {years.map((y) => <div key={y} role="columnheader">{y}</div>)}
          <div role="columnheader" aria-label="Detalhes" />
        </div>
        {rows.map((m) => {
          const entries = visibleEntries(m, filters)
          const isOpen = open.has(m.id)
          return (
            <div key={m.id} className={`mrow-group${isOpen ? ' is-open' : ''}`} id={m.id}>
              <div className="mrow" role="row" onClick={() => toggle(m.id)}>
                <div className="mcell mcell-title" role="cell">
                  <span className="mtitle">{m.title}</span>
                  <span className="msub">{subLabel(m.macro, m.sub)}</span>
                </div>
                {years.map((y) => <YearCell key={y} entries={entries} year={y} />)}
                <div className="mcell mcell-toggle" role="cell">
                  <button className="chev" aria-expanded={isOpen} aria-label={isOpen ? 'Fechar detalhes' : 'Ver detalhes'}
                    onClick={(ev) => { ev.stopPropagation(); toggle(m.id) }}>
                    <svg viewBox="0 0 20 20" aria-hidden><path d="m6 8 4 4 4-4" /></svg>
                  </button>
                </div>
              </div>
              {isOpen && <Detail m={m} entries={entries} />}
            </div>
          )
        })}
      </div>
    </section>
  )
}
