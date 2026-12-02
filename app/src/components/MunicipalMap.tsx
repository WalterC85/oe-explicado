import { useEffect, useMemo, useRef, useState } from 'react'
import { data, fmt, fmtPct, pctChange } from '../data'
import { Info } from './Info'

type Area = 'total' | 'educacao' | 'saude' | 'acao_social'
type Metric = 'valor' | 'variacao'
type Parts = Record<Area | 'cultura', number>
interface Mun { name: string; distrito: string; nuts3: string; d: string; y2026: Parts; y2027: Parts }
interface MapData {
  viewBox: string
  source: Record<'2026' | '2027', { doc: 'oe2026' | 'oe2027'; art: number; page: number }>
  geoSource: string
  municipios: Mun[]
}

const AREAS: { id: Area; label: string }[] = [
  { id: 'total', label: 'Total' },
  { id: 'educacao', label: 'Educação' },
  { id: 'saude', label: 'Saúde' },
  { id: 'acao_social', label: 'Ação social' },
]
// Sequential single-hue ramp (reference palette blue, light -> dark).
const RAMP = ['#cde2fb', '#86b6ef', '#3987e5', '#1c5cab', '#0d366b']
const CHANGE_EDGES = [2, 2.5, 3, 5] // % bins: <2, 2–2.5, 2.5–3, 3–5, ≥5

const eur = (n: number) =>
  n >= 1e6 ? `${fmt(Math.round(n / 1e5) / 10)} M€` : n >= 1e3 ? `${fmt(Math.round(n / 1e3))} mil €` : `${fmt(n)} €`
const pdfHref = (doc: 'oe2026' | 'oe2027', page: number) => `${import.meta.env.BASE_URL}${data.docs[doc].pdf}#page=${page}`

function quantileEdges(values: number[], bins: number) {
  const v = [...values].sort((a, b) => a - b)
  return Array.from({ length: bins - 1 }, (_, i) => v[Math.floor(((i + 1) * v.length) / bins)])
}

export function MunicipalMap() {
  const [map, setMap] = useState<MapData | null>(null)
  const [area, setArea] = useState<Area>('total')
  const [metric, setMetric] = useState<Metric>('valor')
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)
  const [query, setQuery] = useState('')
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    import('../generated/mapa.json').then((m) => setMap(m.default as unknown as MapData))
  }, [])

  const model = useMemo(() => {
    if (!map) return null
    const value = (m: Mun) => {
      const a = m.y2026[area], b = m.y2027[area]
      if (!b) return null
      return metric === 'valor' ? b : a ? pctChange(a, b) : null
    }
    const vals = map.municipios.map(value)
    const present = vals.filter((v): v is number => v !== null)
    const edges = metric === 'valor' ? quantileEdges(present, RAMP.length) : CHANGE_EDGES
    const bin = (v: number) => edges.filter((e) => v >= e).length
    const fmtEdge = metric === 'valor' ? eur : (n: number) => `${fmt(n)}%`
    const legend = RAMP.map((c, i) => ({
      color: c,
      label: i === 0 ? `< ${fmtEdge(edges[0])}` : i === RAMP.length - 1 ? `≥ ${fmtEdge(edges[i - 1])}` : `${fmtEdge(edges[i - 1])} – ${fmtEdge(edges[i])}`,
    }))
    const ranked = vals.map((v, i) => ({ i, v })).filter((r) => r.v !== null).sort((a, b) => (b.v as number) - (a.v as number))
    return { vals, bin, legend, ranked, zeros: vals.filter((v) => v === null).length }
  }, [map, area, metric])

  if (!map || !model) return <section className="card chart-card chart-wide map-card"><p className="muted">A carregar o mapa…</p></section>

  const areaLabel = AREAS.find((a) => a.id === area)!.label
  const fill = (i: number) => (model.vals[i] === null ? 'var(--surface-3)' : RAMP[model.bin(model.vals[i] as number)])
  const shown = sel ?? hover?.i ?? null
  const zeroLabel = area === 'saude' ? 'Saúde não transferida para a câmara' : '0 € neste fundo'
  const fmtVal = (v: number | null) => (v === null ? zeroLabel : metric === 'valor' ? eur(v) : fmtPct(Math.round(v * 10) / 10))

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const t = e.target as SVGElement
    const i = t.dataset.i
    const r = box.current?.getBoundingClientRect()
    if (i === undefined || !r) return setHover(null)
    setHover({ i: Number(i), x: e.clientX - r.left, y: e.clientY - r.top })
  }
  const pick = (name: string) => {
    const i = map.municipios.findIndex((m) => m.name.toLowerCase() === name.trim().toLowerCase())
    if (i >= 0) setSel(i)
  }

  const s26 = map.source['2026'], s27 = map.source['2027']
  const detail = shown !== null ? map.municipios[shown] : null

  return (
    <section className="card chart-card chart-wide map-card">
      <header className="chart-head">
        <h3>
          Descentralização por município
          <Info>
            O Fundo de Financiamento da Descentralização paga às câmaras municipais as competências que passaram do Estado central
            (escolas, centros de saúde, ação social). Valores por município das tabelas anexas à lei de 2026 (art. {s26.art}) e à
            proposta de 2027 (art. {s27.art}). Só Portugal continental. Em euros, os valores refletem sobretudo a dimensão do
            município. {map.geoSource}.
            <span>
              Municípios a cinzento recebem 0 € nessa área. Não é um valor em falta: as verbas por município somam exatamente o
              total fixado no artigo. Na saúde, o fundo só paga as competências transferidas para a câmara; onde continuam com o
              Estado, a lei prevê que a verba siga para o Ministério da Saúde (art. {s27.art}, n.º 7). Os centros de saúde
              continuam a funcionar.
            </span>
          </Info>
        </h3>
        <div className="toggle" role="group" aria-label="Vista">
          <button aria-pressed={!showTable} onClick={() => setShowTable(false)}>Mapa</button>
          <button aria-pressed={showTable} onClick={() => setShowTable(true)}>Tabela</button>
        </div>
      </header>

      <div className="map-controls">
        <div className="toggle" role="group" aria-label="Área">
          {AREAS.map((a) => <button key={a.id} aria-pressed={area === a.id} onClick={() => setArea(a.id)}>{a.label}</button>)}
        </div>
        <div className="toggle" role="group" aria-label="Medida">
          <button aria-pressed={metric === 'valor'} onClick={() => setMetric('valor')}>Valor 2027</button>
          <button aria-pressed={metric === 'variacao'} onClick={() => setMetric('variacao')}>Variação 2026→2027</button>
        </div>
        <input className="map-search" list="municipios-list" placeholder="Procurar município" value={query}
          onChange={(e) => { setQuery(e.target.value); pick(e.target.value) }} aria-label="Procurar município" />
        <datalist id="municipios-list">{map.municipios.map((m) => <option key={m.name} value={m.name} />)}</datalist>
      </div>

      {showTable ? (
        <div className="table-wrap map-table">
          <table>
            <thead><tr><th>Município</th><th>Distrito</th><th className="num">2026</th><th className="num">2027</th><th className="num">Variação</th></tr></thead>
            <tbody>
              {map.municipios.map((m) => {
                const a = m.y2026[area], b = m.y2027[area]
                return (
                  <tr key={m.name}><td>{m.name}</td><td>{m.distrito}</td><td className="num">{fmt(a)} €</td><td className="num">{fmt(b)} €</td>
                    <td className="num">{a && b ? fmtPct(Math.round(pctChange(a, b) * 10) / 10) : '—'}</td></tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="map-layout">
          <div className="map-svg-wrap" ref={box}>
            <svg viewBox={map.viewBox} className="map-svg" role="img" aria-label={`Mapa de ${areaLabel} por município`}
              onPointerMove={onMove} onPointerLeave={() => setHover(null)}
              onClick={(e) => { const i = (e.target as SVGElement).dataset.i; setSel(i === undefined ? null : Number(i)) }}>
              {map.municipios.map((m, i) => <path key={m.name} d={m.d} data-i={i} fill={fill(i)} className="mun" />)}
              {shown !== null && <path d={map.municipios[shown].d} className="mun-active" />}
            </svg>
            {hover && sel === null && (
              <div className="tooltip" style={{ left: hover.x, top: hover.y, transform: `translate(${hover.x > 150 ? 'calc(-100% - 12px)' : '12px'}, -50%)` }}>
                <div className="tooltip-title">{map.municipios[hover.i].name}</div>
                <div className="tooltip-row"><strong>{fmtVal(model.vals[hover.i])}</strong><span className="muted">{metric === 'valor' ? `${areaLabel}, 2027` : areaLabel}</span></div>
              </div>
            )}
          </div>

          <div className="map-side">
            <div className="map-legend" aria-label="Legenda">
              <div className="side-title">{metric === 'valor' ? `${areaLabel} 2027 (quintis)` : `Variação ${areaLabel.toLowerCase()}`}</div>
              {model.legend.map((l) => <div key={l.label} className="legend-row"><span className="swatch" style={{ background: l.color }} />{l.label}</div>)}
              {model.zeros > 0 && <div className="legend-row"><span className="swatch" style={{ background: 'var(--surface-3)' }} />{zeroLabel} ({model.zeros})</div>}
            </div>

            {detail ? (
              <div className="map-detail">
                <div className="map-detail-head">
                  <div><strong>{detail.name}</strong><div className="muted small">{detail.distrito} · {detail.nuts3}</div></div>
                  {sel !== null && <button className="icon-btn" onClick={() => setSel(null)} aria-label="Fechar">✕</button>}
                </div>
                <table>
                  <thead><tr><th /><th className="num">2026</th><th className="num">2027</th><th className="num">Var.</th></tr></thead>
                  <tbody>
                    {AREAS.map((a) => {
                      const x = detail.y2026[a.id], y = detail.y2027[a.id]
                      return (
                        <tr key={a.id} className={a.id === area ? 'is-current' : ''}>
                          <td>{a.label}</td><td className="num">{eur(x)}</td><td className="num">{eur(y)}</td>
                          <td className="num">{x && y ? fmtPct(Math.round(pctChange(x, y) * 10) / 10) : '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                {detail.y2027.saude === 0 && (
                  <p className="map-note">
                    Sem verba de saúde deste fundo: as competências de saúde não foram transferidas para esta câmara e continuam
                    a cargo do Estado (art. {s27.art}, n.º 7). Os centros de saúde continuam a funcionar.
                  </p>
                )}
                <div className="links">
                  <a className="src-link" href={pdfHref(s26.doc, s26.page)} target="_blank" rel="noreferrer">Lei 2026, art. {s26.art} ↗</a>
                  <a className="src-link" href={pdfHref(s27.doc, s27.page)} target="_blank" rel="noreferrer">Proposta 2027, art. {s27.art} ↗</a>
                </div>
              </div>
            ) : (
              <div className="map-rank">
                <div className="side-title">{metric === 'valor' ? 'Maiores valores' : 'Maiores subidas'}</div>
                <ol>
                  {model.ranked.slice(0, 8).map((r) => (
                    <li key={r.i}><button onClick={() => setSel(r.i)}><span>{map.municipios[r.i].name}</span><strong>{fmtVal(r.v)}</strong></button></li>
                  ))}
                </ol>
                <p className="muted small">Passe o rato ou toque num município para ver o detalhe.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
