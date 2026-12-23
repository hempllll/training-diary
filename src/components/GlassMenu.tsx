import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { GlassButton } from './GlassButton'

/** How long (ms) the panel takes to shrink back; matches `.glass-panel` in App.css. */
const CLOSE_MS = 340
/** A floating panel grows upwards if there is at least this much room (px) for it. */
const ROOM_ABOVE = 320

interface GlassMenuProps {
  /** Names the button for screen readers, unless its content does. */
  label?: string
  /** What the button shows. */
  icon: ReactNode
  /** Extra classes for the button, e.g. `pill`. */
  buttonClass?: string
  /** `accent` fills the button with the accent colour, `tint` only tints its glass and icon. */
  tone?: 'accent' | 'tint'
  /** Names the panel, and is its heading unless `heading` is off. */
  title: string
  heading?: boolean
  /** `menu` for a list of actions, `dialog` for anything else. */
  role: 'menu' | 'dialog'
  /** The corner the panel grows out of: that of the button's side of the screen. */
  side: 'left' | 'right'
  /**
   * Places the panel on the screen instead of in the page, so that a card
   * can't cut it off. It then grows upwards if it can, and scrolling closes it.
   */
  floating?: boolean
  contentClass?: string
  /** The panel's content; `close` shrinks it back into the button. */
  children: (close: () => void) => ReactNode
}

/**
 * A glass button that turns into its menu, like in iOS 26: the glass itself
 * grows into the panel while the icon blurs away and the content comes into
 * focus. Closing plays it backwards, and either can interrupt the other.
 */
export function GlassMenu({
  label,
  icon,
  buttonClass,
  tone,
  title,
  heading = true,
  role,
  side,
  floating = false,
  contentClass,
  children,
}: GlassMenuProps) {
  const [open, setOpen] = useState(false)
  /** The panel is in the page: while open, and until it has shrunk back. */
  const [mounted, setMounted] = useState(false)
  /** The button's size, where the panel starts and ends. */
  const [from, setFrom] = useState({ width: 0, height: 0 })
  /** The content's size, which the panel grows to. */
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  /** Counts openings: each one starts with fresh content, even while the last still shrinks. */
  const [openings, setOpenings] = useState(0)
  const [up, setUp] = useState(false)
  const [position, setPosition] = useState<CSSProperties>()
  const button = useRef<HTMLButtonElement>(null)
  const content = useRef<HTMLDivElement>(null)

  function measureButton() {
    if (button.current) setFrom({ width: button.current.offsetWidth, height: button.current.offsetHeight })
  }

  function show() {
    measureButton()
    if (floating && button.current) {
      // The button may be swollen by the touch, so go by its centre.
      const box = button.current.getBoundingClientRect()
      const { offsetWidth: width, offsetHeight: height } = button.current
      const left = box.left + (box.width - width) / 2
      const top = box.top + (box.height - height) / 2
      const growUp = top + height > ROOM_ABOVE
      setUp(growUp)
      setPosition({
        position: 'fixed',
        ...(side === 'left'
          ? { left, right: 'auto' }
          : { left: 'auto', right: document.documentElement.clientWidth - left - width }),
        ...(growUp ? { top: 'auto', bottom: window.innerHeight - top - height } : { top, bottom: 'auto' }),
      })
    }
    setOpenings((n) => n + 1)
    setMounted(true)
    setOpen(true)
  }

  const close = () => setOpen(false)

  // The panel first renders at the button's size. Measuring makes the browser
  // register that size, so setting the real one right after (still before
  // anything is painted) starts the CSS transition between the two. Later on
  // the panel follows its content whenever that changes size.
  useLayoutEffect(() => {
    if (!open) {
      if (!mounted) return
      measureButton() // its text may have changed meanwhile
      button.current?.focus({ preventScroll: true })
      return
    }
    const el = content.current
    if (!el) return
    const measure = () => setSize({ width: el.offsetWidth, height: el.offsetHeight })
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [open, mounted, openings])

  useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => {
        setMounted(false)
        setSize(null)
      }, CLOSE_MS)
      return () => clearTimeout(timer)
    }
    // Listening on the window works wherever the focus is: it is lost when a
    // tapped item makes way for something else.
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKeyDown)
    if (floating) window.addEventListener('scroll', close, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', close)
    }
  }, [open, floating])

  const grown = open && size !== null
  const sizes = {
    '--from-w': `${from.width}px`,
    '--from-h': `${from.height}px`,
    ...(size && { '--w': `${size.width}px`, '--h': `${size.height}px` }),
  } as CSSProperties

  return (
    <div className="glass-menu" data-side={side} data-grow={up ? 'up' : 'down'} data-tone={tone}>
      <GlassButton
        ref={button}
        // The panel takes the button's place, starting out looking just like it.
        className={[buttonClass, mounted && 'replaced'].filter(Boolean).join(' ')}
        aria-label={label}
        aria-haspopup={role}
        aria-expanded={open}
        onClick={() => (open ? close() : show())}
      >
        {icon}
      </GlassButton>

      {/* Catches a tap anywhere else, which closes the menu. */}
      {open && <div className="menu-backdrop" onClick={close} />}
      {mounted && (
        <div
          className={grown ? 'glass-panel open' : 'glass-panel'}
          role={role}
          aria-label={title}
          // Shrinking back: already gone for screen readers, keyboard and taps.
          aria-hidden={!open}
          inert={!open}
          style={{ ...sizes, ...position }}
        >
          <span className="glass-panel-icon" aria-hidden="true">
            {icon}
          </span>
          <div key={openings} ref={content} className={['glass-panel-content', contentClass].filter(Boolean).join(' ')}>
            {heading && (
              <p className="glass-panel-title" aria-hidden="true">
                {title}
              </p>
            )}
            {children(close)}
          </div>
        </div>
      )}
    </div>
  )
}
