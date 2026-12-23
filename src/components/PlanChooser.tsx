import type { TrainingDay } from '../diary'
import { planSummary } from '../ui/format'

interface PlanChooserProps {
  days: TrainingDay[]
  onChoose: (dayId: string) => void
  onWithoutPlan: () => void
}

/** Asks which plan to track a training day for, or none: the content of the + menu. */
export function PlanChooser({ days, onChoose, onWithoutPlan }: PlanChooserProps) {
  return (
    <>
      <button type="button" className="glass-item" onClick={onWithoutPlan}>
        <span className="row-main">
          <span className="row-title">Without a plan</span>
          <span className="row-sub">Add exercises as you go</span>
        </span>
      </button>
      {days.length > 0 && <hr />}
      {days.map((d) => (
        <button key={d.id} type="button" className="glass-item" onClick={() => onChoose(d.id)}>
          <span className="row-main">
            <span className="row-title">{d.name}</span>
            <span className="row-sub">{planSummary(d.exerciseIds.length)}</span>
          </span>
        </button>
      ))}
    </>
  )
}
