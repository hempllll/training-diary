import { useEffect, useRef, useState, type ComponentProps } from 'react'

/** How long (ms) a button stays lit at least, so that a quick tap shows too. */
const MIN_LIT_MS = 140

/**
 * A round glass button that swells and lights up the moment a finger lands on
 * it. This is tracked here instead of with CSS `:active`, which lasts only as
 * long as the touch: a quick tap would be over before anything is visible.
 */
export function GlassButton({ className, ...props }: Omit<ComponentProps<'button'>, 'type'>) {
  const [pressed, setPressed] = useState(false)
  const pressedAt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  function press() {
    clearTimeout(timer.current)
    pressedAt.current = performance.now()
    setPressed(true)
  }

  function release() {
    clearTimeout(timer.current)
    const left = MIN_LIT_MS - (performance.now() - pressedAt.current)
    timer.current = setTimeout(() => setPressed(false), Math.max(0, left))
  }

  return (
    <button
      {...props}
      type="button"
      className={['glass-button', pressed && 'pressed', className].filter(Boolean).join(' ')}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
    />
  )
}
