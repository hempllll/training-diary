import { useEffect, useRef, useState } from 'react'
import { dayFilters, exerciseChoices, filterLabels, NO_FILTER, PERIODS, type DayFilter, type Diary } from '../diary'
import { Icon } from './Icon'

interface FilterMenuProps {
  diary: Diary
  filter: DayFilter
  onChange: (filter: DayFilter) => void
  /** How many training days match the filter. */
  count: number
}

/**
 * The home screen's filter button. It drops down a menu to filter by
 * plan, period and exercise, applied right away. With a filter on, the button
 * is tinted and followed by what is chosen and a ✕ that shows all days again.
 */
export function FilterMenu({ diary, filter, onChange, count }: FilterMenuProps) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const labels = filterLabels(diary, filter)
  const active = labels.length > 0

  function close() {
    setOpen(false)
    button.current?.focus({ preventScroll: true })
  }

  /** Show all training days again. */
  function reset() {
    onChange(NO_FILTER)
    // The tapped button disappears; keep the keyboard focus nearby.
    button.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  function togglePlan(id: string) {
    const plans = new Set(filter.plans)
    if (!plans.delete(id)) plans.add(id)
    onChange({ ...filter, plans })
  }

  return (
    <div className="filter-bar">
      <button
        ref={button}
        type="button"
        className={active ? 'filter-button active' : 'filter-button'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon>
          <path d="M4 7h16M7 12h10M10 17h4" />
        </Icon>
        {active ? `Filter · ${labels.length}` : 'Filter'}
      </button>
      {active && (
        <>
          <span className="filter-summary muted">{labels.join(', ')}</span>
          <button type="button" className="icon filter-clear" aria-label="Clear filter" onClick={reset}>
            ✕
          </button>
        </>
      )}

      {open && (
        <>
          {/* Catches a tap anywhere else, which closes the menu. */}
          <div className="menu-backdrop" onClick={close} />
          <div className="filter-menu" role="dialog" aria-label="Filter training days">
            <div className="filter-head">
              <h2>Filter</h2>
              {active && (
                <button type="button" className="icon filter-reset" onClick={reset}>
                  Reset
                </button>
              )}
            </div>

            <div className="field">
              <span className="field-label">Plans</span>
              <div className="chips" role="group" aria-label="Plans">
                {dayFilters(diary).map((p) => (
                  <button key={p.id} type="button" aria-pressed={filter.plans.has(p.id)} onClick={() => togglePlan(p.id)}>
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field-label">Period</span>
              <div className="chips" role="group" aria-label="Period">
                {PERIODS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={p.id === filter.period}
                    onClick={() => onChange({ ...filter, period: p.id })}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="field">
              <span className="field-label">Exercise</span>
              <select
                className="text-input"
                value={filter.exerciseId ?? ''}
                onChange={(e) => onChange({ ...filter, exerciseId: e.target.value || null })}
              >
                <option value="">Any exercise</option>
                {exerciseChoices(diary).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <button type="button" className="primary" onClick={close}>
              {count === 0 ? 'No matching days' : `Show ${count} ${count === 1 ? 'day' : 'days'}`}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
