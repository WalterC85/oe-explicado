import { useState, type ReactNode } from 'react'
import { data, fmt, fmtEurM, fmtPct, macroById, macros, pctChange, type Measure } from '../data'
import { matchesExceptArea, type Filters } from '../filters'
import { Info } from './Info'
import { useTooltip } from './Tooltip'

/* ---------- shared pieces ---------- */

function ChartCard(props: { title: string; info: ReactNode; legend?: ReactNode; table: ReactNode; children: ReactNode; wide?: boolean }) {
  const [showTable, setShowTable] = useState(false)
  return (
    <section className={`card chart-card${props.wide ? ' chart-wide' : ''}`}>
      <header className="chart-head">
        <h3>{props.title} <Info>{props.info}</Info></h3>
        <div className="toggle" role="group" aria-label="Vista">
          <button aria-pressed={!showTable} onClick={() => setShowTable(false)}>Gráfico</button>
          <button aria-pressed={showTable} onClick={() => setShowTable(true)}>Tabela</button>
        </div>
      </header>
      {props.legend && !showTable && <div className="legend">{props.legend}</div>}
      {showTable ? <div className="table-wrap">{props.table}</div> : props.children}
    </section>
  )
}

const Swatch = ({ v, label }: { v: string; label: string }) => (
  <span className="legend-item">
    <span className="swatch" style={{ background: `var(${v})` }} />
    {label}
  </span>
)

/* ---------- stat tiles (global, not filtered) ---------- */

function Tile(props: { label: string; value: string; delta?: string; info: ReactNode }) {
  return (
    <div className="card tile">
      <div className="tile-label">{props.label} <Info>{props.info}</Info></div>
      <div className="tile-value">{props.value}</div>
      {props.delta && <div className="tile-delta">{props.delta}</div>}
    </div>
  )
}

export function StatTiles() {
  const { kpis } = data.charts
  const c = data.counts
  const vs = (a: number, b: number) => `${fmtPct(Math.round(pctChange(a, b) * 10) / 10)} vs 2026`
  return (
    <div className="tiles">
      <Tile label="Artigos da lei" value={`${c.artigos2026} → ${c.artigos2027}`} delta={`+${c.alteracoes2027} alterações no Parlamento`}
        info={<>Lei de 2026 ({c.artigos2026} artigos) e proposta de 2027 ({c.artigos2027}). As {c.alteracoes2027} alterações aprovadas no Parlamento são conhecidas pela imprensa.</>} />
      <Tile label="Isento de IRS (2027)" value={`${fmt(kpis.minimo.v2027)} €`} delta={vs(kpis.minimo.v2026, kpis.minimo.v2027)}
        info={<>Rendimento anual até ao qual não se paga IRS. Em 2026: {fmt(kpis.minimo.v2026)} €. Proposta 2027, art. {kpis.minimo.art2027}.</>} />
      <Tile label="Nova dívida máx. (2027)" value={fmtEurM(kpis.divida.v2027 / 1e6)} delta={vs(kpis.divida.v2026, kpis.divida.v2027)}
        info={<>Limite ao aumento líquido da dívida direta do Estado. Em 2026: {fmtEurM(kpis.divida.v2026 / 1e6)}. Proposta 2027, art. {kpis.divida.art2027}.</>} />
      <Tile label="IVA para a Segurança Social" value={fmtEurM(kpis.ivaSS.v2027 / 1e6)} delta={vs(kpis.ivaSS.v2026, kpis.ivaSS.v2027)}
        info={<>Parte da receita do IVA entregue à Segurança Social em 2027. Em 2026: {fmtEurM(kpis.ivaSS.v2026 / 1e6)}. Proposta 2027, art. {kpis.ivaSS.art2027}.</>} />
    </div>
  )
}

/* ---------- measures per area, stacked by which year's document has them ---------- */

type Bucket = 'so2026' | 'ambos' | 'so2027'
const BUCKETS: { id: Bucket; label: string; v: string }[] = [
  { id: 'so2026', label: 'Só em 2026', v: '--series-1' },
  { id: 'ambos', label: 'Nos dois anos', v: '--series-3' },
  { id: 'so2027', label: 'Novo em 2027', v: '--series-2' },
]

function bucketOf(m: Measure): Bucket {
  const has26 = m.entries.some((e) => e.y === 2026)
  const has27 = m.entries.some((e) => e.y === 2027 && !/^Não consta|^Nenhum/.test(e.text))
  return has26 && has27 ? 'ambos' : has26 ? 'so2026' : 'so2027'
}

export function AreaChart({ filters, set }: { filters: Filters; set: (p: Partial<Filters>) => void }) {
  const { box, bind, layer, hide } = useTooltip()
  const pool = data.measures.filter((m) => matchesExceptArea(m, filters))
  const macro = filters.macro ? macroById.get(filters.macro) : undefined

  const rows = (macro ? macro.subs : macros).map((g) => {
    const ms = pool.filter((m) => (macro ? m.macro === macro.id && m.sub === g.id : m.macro === g.id))
    const counts = { so2026: 0, ambos: 0, so2027: 0 } as Record<Bucket, number>
    ms.forEach((m) => counts[bucketOf(m)]++)
    return { id: g.id, label: g.pt, counts, total: ms.length }
  })
  const max = Math.max(1, ...rows.map((r) => r.total))
  const selected = macro ? filters.sub : filters.macro

  const pick = (id: string) => {
    hide()
    if (macro) set({ sub: filters.sub === id ? '' : id })
    else set({ macro: id })
  }

  return (
    <ChartCard
      wide
      title={macro ? macro.pt : 'Medidas por área'}
      info={<>Quantas medidas aparecem só na lei de 2026, nos dois anos, ou só em 2027. Clique numa barra para filtrar. Conta medidas, não dinheiro: os montantes por área estão nos mapas do Orçamento, ainda não incluídos.</>}
      legend={BUCKETS.map((b) => <Swatch key={b.id} v={b.v} label={b.label} />)}
      table={
        <table>
          <thead><tr><th>{macro ? 'Subárea' : 'Área'}</th>{BUCKETS.map((b) => <th key={b.id} className="num">{b.label}</th>)}<th className="num">Total</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td>{r.label}</td>{BUCKETS.map((b) => <td key={b.id} className="num">{r.counts[b.id]}</td>)}<td className="num">{r.total}</td></tr>
          ))}</tbody>
        </table>
      }
    >
      <div className="hbar-chart" ref={box}>
        {rows.map((r) => {
          const segs = BUCKETS.filter((b) => r.counts[b.id] > 0)
          return (
            <button
              key={r.id}
              className={`hbar-row${selected === r.id ? ' is-selected' : ''}`}
              onClick={() => pick(r.id)}
              {...bind(r.label, [...BUCKETS.map((b) => ({ key: `var(${b.v})`, value: String(r.counts[b.id]), label: b.label })), { value: String(r.total), label: 'Total' }])}
            >
              <span className="hbar-label">{r.label}</span>
              <span className="hbar-track">
                <span className="hbar-stack" style={{ width: `${(r.total / max) * 100}%` }}>
                  {segs.map((b) => (
                    <span key={b.id} className="hbar-seg" style={{ flexGrow: r.counts[b.id], background: `var(${b.v})` }} />
                  ))}
                </span>
                <span className="hbar-value">{r.total}</span>
              </span>
            </button>
          )
        })}
        {layer}
      </div>
    </ChartCard>
  )
}

/* ---------- transfers to local government and regions ---------- */

export function TransfersChart({ wide = false }: { wide?: boolean }) {
  const { box, bind, layer } = useTooltip()
  const rows = data.charts.autarquias
  const max = Math.max(...rows.map((r) => Math.max(r.v2026, r.v2027)))
  return (
    <ChartCard
      wide={wide}
      title="Transferências para autarquias"
      info={<>Milhões de euros. Fonte: lei 2026 art. 100, 110 e 128; proposta 2027 art. 80, 89 e 107. A versão final de 2027 ainda não foi publicada.</>}
      legend={<><Swatch v="--series-1" label="2026 (lei)" /><Swatch v="--series-2" label="2027 (proposta)" /></>}
      table={
        <table>
          <thead><tr><th>Verba</th><th className="num">2026</th><th className="num">2027</th><th className="num">Variação</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.label}><td>{r.label}</td><td className="num">{fmtEurM(r.v2026)}</td><td className="num">{fmtEurM(r.v2027)}</td><td className="num">{fmtPct(Math.round(pctChange(r.v2026, r.v2027) * 10) / 10)}</td></tr>
          ))}</tbody>
        </table>
      }
    >
      <div className="pair-chart" ref={box}>
        {rows.map((r) => {
          const ch = fmtPct(Math.round(pctChange(r.v2026, r.v2027) * 10) / 10)
          return (
            <div key={r.label} className="pair-row" {...bind(r.label, [
              { key: 'var(--series-1)', value: fmtEurM(r.v2026), label: '2026 (lei)' },
              { key: 'var(--series-2)', value: fmtEurM(r.v2027), label: '2027 (proposta)' },
              { value: ch, label: 'variação' },
            ])}>
              <span className="hbar-label">{r.label}</span>
              <span className="pair-bars">
                <span className="pair-bar" style={{ width: `${(r.v2026 / max) * 100}%`, background: 'var(--series-1)' }} />
                <span className="pair-bar" style={{ width: `${(r.v2027 / max) * 100}%`, background: 'var(--series-2)' }} />
              </span>
              <span className="pair-value">{fmtEurM(r.v2027)} <span className="muted">{ch}</span></span>
            </div>
          )
        })}
        {layer}
      </div>
    </ChartCard>
  )
}

/* ---------- IRS 2027 rates per bracket ---------- */

export function IrsChart({ wide = false }: { wide?: boolean }) {
  const { box, bind, layer } = useTooltip()
  const { rates, art } = data.charts.irs2027
  const top = 50
  const ticks = [0, 10, 20, 30, 40, 50]
  return (
    <ChartCard
      wide={wide}
      title="Taxas de IRS 2027 por escalão"
      info={<>Cada taxa aplica-se só à parte do rendimento dentro desse escalão. Proposta 2027, art. {art}. As taxas dos escalões 2 a 5 são 0,5 pontos mais baixas do que as impressas na lei de 2026; segundo a imprensa, essa descida veio de uma lei separada de 2026, não deste Orçamento.</>}
      table={
        <table>
          <thead><tr><th>Escalão</th><th className="num">Taxa</th></tr></thead>
          <tbody>{rates.map((r, i) => <tr key={i}><td>{i + 1}.º</td><td className="num">{fmt(r)}%</td></tr>)}</tbody>
        </table>
      }
    >
      <div className="col-chart" ref={box}>
        <div className="col-grid" aria-hidden>
          {ticks.map((t) => (
            <div key={t} className="col-gridline" style={{ bottom: `${(t / top) * 100}%` }}><span>{t}%</span></div>
          ))}
        </div>
        <div className="col-plot">
          {rates.map((r, i) => (
            <div key={i} className="col-slot" {...bind(`${i + 1}.º escalão`, [{ value: `${fmt(r)}%`, label: 'taxa' }])}>
              <div className="col" style={{ height: `${(r / top) * 100}%` }}>
                {(i === 0 || i === rates.length - 1) && <span className="col-value">{fmt(r)}%</span>}
              </div>
              <span className="col-label">{i + 1}.º</span>
            </div>
          ))}
        </div>
        {layer}
      </div>
    </ChartCard>
  )
}
