import { useState } from 'react'
import { AreaChart, IrsChart, StatTiles, TransfersChart } from './components/Dashboard'
import { Info } from './components/Info'
import { MunicipalMap } from './components/MunicipalMap'
import { MeasureTable } from './components/MeasureTable'
import { Sidebar } from './components/Sidebar'
import { data, docLabel, fmtDate, macroById, macros, pdfLink, profileById, site, stageById, subLabel } from './data'
import { EMPTY, matches, useFilters, type Filters } from './filters'
import { useTheme } from './theme'

function ActiveFilters({ filters, set }: { filters: Filters; set: (p: Partial<Filters>) => void }) {
  const chips: { key: keyof Filters; label: string }[] = []
  if (filters.macro) chips.push({ key: 'macro', label: macroById.get(filters.macro)?.pt ?? filters.macro })
  if (filters.sub) chips.push({ key: 'sub', label: subLabel(filters.macro, filters.sub) })
  if (filters.profile) chips.push({ key: 'profile', label: profileById.get(filters.profile)?.pt ?? filters.profile })
  if (filters.year) chips.push({ key: 'year', label: filters.year })
  if (filters.stage) chips.push({ key: 'stage', label: stageById.get(filters.stage)?.pt ?? filters.stage })
  if (filters.q) chips.push({ key: 'q', label: `“${filters.q}”` })
  if (!chips.length) return null
  return (
    <div className="active-filters">
      {chips.map((c) => (
        <button key={c.key} className="active-chip" onClick={() => set({ [c.key]: '' })} aria-label={`Remover filtro ${c.label}`}>
          {c.label} <span aria-hidden>✕</span>
        </button>
      ))}
    </div>
  )
}

/** The "Como foi feito" link opens the collapsed section before the browser jumps to it. */
function openAbout() {
  const d = document.getElementById('sobre')
  if (d instanceof HTMLDetailsElement) d.open = true
}

export default function App() {
  const [filters, set] = useFilters()
  const [theme, toggleTheme] = useTheme()
  const [drawer, setDrawer] = useState(false)
  const shown = data.measures.filter((m) => matches(m, filters))
  const activeCount = (Object.keys(EMPTY) as (keyof Filters)[]).filter((k) => filters[k]).length

  const showTransfers = (!filters.macro || filters.macro === 'autarquias') && !filters.profile && !filters.q
  const showMap = (!filters.macro || (filters.macro === 'autarquias' && (!filters.sub || filters.sub === 'municipios'))) && !filters.profile && !filters.q
  const showIrs = (!filters.macro || (filters.macro === 'impostos' && (!filters.sub || filters.sub === 'irs'))) && !filters.q && filters.year !== '2026'

  return (
    <div className="layout">
      <Sidebar filters={filters} set={set} open={drawer} onClose={() => setDrawer(false)} theme={theme} toggleTheme={toggleTheme} />

      <main className="main">
        <div className="topbar">
          <span className="brand-mark" aria-hidden>OE</span>
          <button className="filters-btn" onClick={() => setDrawer(true)}>
            Filtros{activeCount > 0 && <span className="badge-count">{activeCount}</span>}
          </button>
        </div>

        <header className="card hero">
          <div>
            <h1>O Orçamento, explicado</h1>
            <p className="lead">Lei do Orçamento 2026 · Proposta 2027 · em linguagem simples</p>
            <p className="hero-note">
              Site independente, não oficial. <a href="#sobre" onClick={openAbout}>Como foi feito</a>
            </p>
          </div>
          <div className="hero-box">
            <div className="hero-box-label">
              OE2027
              <Info label="Ponto da situação">
                Situação a {fmtDate(site.lastUpdated)}: o Orçamento de 2027 foi aprovado no Parlamento a 24 nov. 2026, com 343 alterações à proposta do Governo.
                O texto final ainda não foi publicado em Diário da República. Até lá, as alterações do Parlamento aparecem como “Só imprensa”.
              </Info>
            </div>
            <div className="hero-box-value">Aprovado</div>
            <div className="hero-box-note">texto final por publicar</div>
          </div>
        </header>

        <StatTiles />

        <div className="results-bar">
          <h2 className="results-count">{shown.length} {shown.length === 1 ? 'medida' : 'medidas'}</h2>
          <ActiveFilters filters={filters} set={set} />
        </div>

        <section className="dash" aria-label="Gráficos">
          <AreaChart filters={filters} set={set} />
          {showMap && <MunicipalMap />}
          {showIrs && <IrsChart wide={!showTransfers} />}
          {showTransfers && <TransfersChart wide={!showIrs} />}
        </section>

        <section className="mpanels" aria-label="Medidas">
          {shown.length === 0 && <p className="empty">Nenhuma medida corresponde aos filtros.</p>}
          {macros.map((mac) => {
            const inMacro = shown.filter((m) => m.macro === mac.id)
            return inMacro.length ? <MeasureTable key={mac.id} macro={mac} measures={inMacro} filters={filters} /> : null
          })}
        </section>

        <details className="card fora">
          <summary>O que não está no Orçamento</summary>
          <dl>
            {data.foraDoOrcamento.map((f) => (
              <div key={f.title}><dt>{f.title}</dt><dd>{f.text}</dd></div>
            ))}
          </dl>
        </details>

        <details id="sobre" className="card fora">
          <summary>Como foi feito</summary>
          <dl>
            {site.metodologia.map((f) => (
              <div key={f.title}><dt>{f.title}</dt><dd>{f.text}</dd></div>
            ))}
          </dl>
        </details>

        <footer id="fontes" className="sources">
          <div>
            <strong>Fontes oficiais</strong>
            {(['oe2026', 'oe2027'] as const).map((k) => (
              <a key={k} href={pdfLink({ y: 2026, stage: 'lei', text: '', doc: k, page: 1 })} target="_blank" rel="noreferrer">{docLabel(k)}</a>
            ))}
          </div>
          <div>
            <strong>Mapa</strong>
            <span>
              {data.mapaFonte}{' '}
              (<a href="https://creativecommons.org/licenses/by/4.0/deed.pt" target="_blank" rel="noreferrer">licença</a>).
            </span>
          </div>
          <div>
            <strong>Imprensa (alterações de 2027)</strong>
            {data.fontesImprensa.map((u) => (
              <a key={u} href={u} target="_blank" rel="noreferrer">{new URL(u).hostname.replace(/^www\./, '')}</a>
            ))}
          </div>
          <div>
            <strong>Sobre este site</strong>
            <span>{site.naoOficial}</span>
          </div>
          <p className="footer-meta">
            <span>Última atualização: <time dateTime={site.lastUpdated}>{fmtDate(site.lastUpdated)}</time></span>
            <span>Descreve as medidas sem as avaliar.</span>
          </p>
        </footer>
      </main>
    </div>
  )
}
