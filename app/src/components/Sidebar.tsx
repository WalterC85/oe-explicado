import { data, macros, STAGES, stageById } from '../data'
import { EMPTY, matchesExceptArea, type Filters } from '../filters'
import type { Theme } from '../theme'
import { Info } from './Info'
import { StageBadge } from './StageBadge'

interface Props {
  filters: Filters
  set: (p: Partial<Filters>) => void
  open: boolean
  onClose: () => void
  theme: Theme
  toggleTheme: () => void
}

export function Sidebar({ filters, set, open, onClose, theme, toggleTheme }: Props) {
  const pool = data.measures.filter((m) => matchesExceptArea(m, filters))
  const countMacro = (id: string) => pool.filter((m) => m.macro === id).length
  const countSub = (mac: string, id: string) => pool.filter((m) => m.macro === mac && m.sub === id).length
  const active = (Object.keys(EMPTY) as (keyof Filters)[]).some((k) => filters[k])

  return (
    <>
      <div className={`scrim${open ? ' is-open' : ''}`} onClick={onClose} aria-hidden />
      <aside className={`sidebar${open ? ' is-open' : ''}`} aria-label="Filtros">
        <div className="brand">
          <span className="brand-mark" aria-hidden>OE</span>
          <span className="brand-name">Orçamento<br />explicado</span>
          <button className="icon-btn close-drawer" onClick={onClose} aria-label="Fechar filtros">✕</button>
        </div>

        <label className="search">
          <svg viewBox="0 0 20 20" aria-hidden><circle cx="9" cy="9" r="6" /><path d="m14 14 4 4" /></svg>
          <input type="search" placeholder="Pesquisar" value={filters.q} onChange={(e) => set({ q: e.target.value })} aria-label="Pesquisar medidas" />
        </label>

        <nav className="side-section" aria-label="Áreas">
          <div className="side-title">Áreas</div>
          <button className="nav-item" aria-current={!filters.macro} onClick={() => set({ macro: '' })}>
            <span>Todas as áreas</span><span className="count">{pool.length}</span>
          </button>
          {macros.map((m) => {
            const n = countMacro(m.id)
            const isOpen = filters.macro === m.id
            return (
              <div key={m.id}>
                <button
                  className="nav-item"
                  aria-current={isOpen && !filters.sub}
                  aria-expanded={isOpen}
                  disabled={n === 0 && !isOpen}
                  onClick={() => set({ macro: isOpen && !filters.sub ? '' : m.id, sub: '' })}
                >
                  <span>{m.pt}</span><span className="count">{n}</span>
                </button>
                {isOpen && (
                  <div className="nav-sub">
                    {m.subs.map((s) => {
                      const ns = countSub(m.id, s.id)
                      return (
                        <button key={s.id} className="nav-item nav-item-sub" aria-current={filters.sub === s.id} disabled={ns === 0 && filters.sub !== s.id}
                          onClick={() => set({ sub: filters.sub === s.id ? '' : s.id })}>
                          <span>{s.pt}</span><span className="count">{ns}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </nav>

        <div className="side-section">
          <div className="side-title">
            Para quem
            <Info label="Como são escolhidos os perfis">
              <span>Uma medida só é marcada para um grupo quando a lei nomeia esse grupo ou muda diretamente o seu dinheiro, impostos ou direitos.</span>
              <span>Medidas que afetam toda a gente, como o IVA dos alimentos, aparecem em todos os perfis.</span>
              <span>Medidas de um local concreto (portagens, estradas, obras) não têm perfil: veja as áreas e o mapa. Por isso, muitas medidas só aparecem sem filtro de perfil.</span>
            </Info>
          </div>
          <select value={filters.profile} onChange={(e) => set({ profile: e.target.value })} aria-label="Perfil">
            <option value="">Todas as medidas</option>
            {data.taxonomy.profiles.map((p) => <option key={p.id} value={p.id}>{p.pt}</option>)}
          </select>
        </div>

        <div className="side-section">
          <div className="side-title">Ano</div>
          <div className="segmented" role="group" aria-label="Ano">
            {(['', '2026', '2027'] as const).map((y) => (
              <button key={y || 'all'} aria-pressed={filters.year === y} onClick={() => set({ year: y })}>{y || 'Ambos'}</button>
            ))}
          </div>
        </div>

        <div className="side-section">
          <div className="side-title">
            Fonte
            <Info label="O que significa cada fonte">
              {STAGES.map((s) => (
                <span key={s} className="info-line"><StageBadge stage={s} /> {stageById.get(s)?.desc}</span>
              ))}
            </Info>
          </div>
          <div className="stage-pick" role="group" aria-label="Fonte">
            <button className="pill" aria-pressed={!filters.stage} onClick={() => set({ stage: '' })}>Todas</button>
            {STAGES.map((s) => (
              <button key={s} className="pill" aria-pressed={filters.stage === s} onClick={() => set({ stage: filters.stage === s ? '' : s })}>
                {stageById.get(s)?.pt}
              </button>
            ))}
          </div>
        </div>

        <div className="side-foot">
          {active ? <button className="link-btn" onClick={() => set(EMPTY)}>Limpar filtros</button> : <span />}
          <button className="icon-btn" onClick={toggleTheme} aria-label={theme === 'light' ? 'Mudar para tema escuro' : 'Mudar para tema claro'} title="Tema">
            {theme === 'light' ? '☾' : '☀'}
          </button>
        </div>
      </aside>
    </>
  )
}
