import { useState, type ReactNode } from 'react'
import type { ActiveWorkout } from '../diary'
import { formatDate } from '../ui/format'

interface ResumeMenuProps {
  active: ActiveWorkout
  onResume: () => void
  /** The choice of what to track instead. */
  chooser: ReactNode
}

/**
 * What the header offers while a training day is in progress (or being
 * edited): go back to it, or track a new one instead. Nothing is discarded
 * until a plan for the new one is chosen.
 */
export function ResumeMenu({ active, onResume, chooser }: ResumeMenuProps) {
  const [replacing, setReplacing] = useState(false)
  const { dayName, date } = active.workout
  const name = `${dayName}, ${formatDate(date)}`

  if (replacing) {
    return (
      <>
        <p className="menu-note">
          {active.editing ? `Discards your changes to ${name}.` : `Discards ${name}, which isn’t finished.`}
        </p>
        {chooser}
      </>
    )
  }
  return (
    <>
      <button type="button" className="glass-item" onClick={onResume}>
        <span className="row-main">
          <span className="row-title">{active.editing ? 'Resume editing' : 'Resume training day'}</span>
          <span className="row-sub">{name}</span>
        </span>
      </button>
      <hr />
      <button type="button" className="glass-item" onClick={() => setReplacing(true)}>
        <span className="row-main">
          <span className="row-title">Track a new day…</span>
          <span className="row-sub">{active.editing ? 'Discards your changes' : 'Discards the one in progress'}</span>
        </span>
      </button>
    </>
  )
}
