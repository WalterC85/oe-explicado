import { useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * (i) icon that reveals secondary text. Opens on mouse hover, on click/tap, and on keyboard
 * (Enter/Space). Closes on Escape, on outside click, or when the mouse leaves.
 */
export function Info({ children, label = 'Mais informação' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const [alignRight, setAlignRight] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)

  const show = () => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setAlignRight(r.left + 300 > window.innerWidth)
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <span
      className="info"
      ref={ref}
      onPointerEnter={(e) => e.pointerType === 'mouse' && show()}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
    >
      <button type="button" className="info-btn" aria-label={label} aria-expanded={open} onClick={() => (open ? setOpen(false) : show())}>
        i
      </button>
      {open && (
        <span className={`info-pop${alignRight ? ' is-right' : ''}`} role="tooltip">
          {children}
        </span>
      )}
    </span>
  )
}
