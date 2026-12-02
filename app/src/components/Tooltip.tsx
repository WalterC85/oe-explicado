import { useRef, useState, type ReactNode } from 'react'

export interface TipRow { key?: string; value: string; label: string }
interface TipState { x: number; y: number; flip: boolean; title: string; rows: TipRow[] }

/**
 * Per-chart tooltip. `bind(title, rows)` returns the props to spread on a hit target:
 * it shows on pointer hover and on keyboard focus, so values are never mouse-only.
 */
export function useTooltip() {
  const box = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<TipState | null>(null)

  const place = (title: string, rows: TipRow[], clientX: number, clientY: number) => {
    const r = box.current?.getBoundingClientRect()
    if (!r) return
    const x = clientX - r.left
    setTip({ x, y: clientY - r.top, flip: x > r.width * 0.6, title, rows })
  }

  const bind = (title: string, rows: TipRow[]) => ({
    tabIndex: 0,
    'aria-label': `${title}: ${rows.map((r) => `${r.label} ${r.value}`).join(', ')}`,
    onPointerMove: (e: React.PointerEvent) => place(title, rows, e.clientX, e.clientY),
    onPointerLeave: () => setTip(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      const b = e.currentTarget.getBoundingClientRect()
      place(title, rows, b.left + b.width / 2, b.top)
    },
    onBlur: () => setTip(null),
  })

  const layer: ReactNode = tip && (
    <div
      className="tooltip"
      role="presentation"
      style={{
        left: tip.x,
        top: tip.y,
        transform: `translate(${tip.flip ? 'calc(-100% - 12px)' : '12px'}, -50%)`,
      }}
    >
      <div className="tooltip-title">{tip.title}</div>
      {tip.rows.map((r) => (
        <div className="tooltip-row" key={r.label}>
          {r.key && <span className="line-key" style={{ background: r.key }} />}
          <strong>{r.value}</strong>
          <span className="muted">{r.label}</span>
        </div>
      ))}
    </div>
  )

  const hide = () => setTip(null)

  return { box, bind, layer, hide }
}
