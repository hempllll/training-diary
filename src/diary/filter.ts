/** Filtering the tracked training days on the home screen. Pure functions. */
import { dayFilters, sortWorkouts } from './diary'
import { addDays, exerciseChoices, spanStart } from './stats'
import type { Diary, Workout } from './types'

export type Period = 'all' | '4w' | '3m' | 'year'

export const PERIODS: { id: Period; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: '4w', label: '4 weeks' },
  { id: '3m', label: '3 months' },
  { id: 'year', label: 'This year' },
]

/** Which training days to show; a day has to match every part. */
export interface DayFilter {
  /** Plan ids, any of which matches; empty = all plans. */
  plans: ReadonlySet<string>
  period: Period
  /** Only days this exercise was done on; null = any. */
  exerciseId: string | null
}

export const NO_FILTER: DayFilter = { plans: new Set(), period: 'all', exerciseId: null }

/** The first date inside `period` up to `today`, or null for all time. */
export function periodStart(period: Period, today: string): string | null {
  if (period === '4w') return addDays(today, -27) // 28 days, today included
  if (period === '3m') return spanStart('3m', today)
  if (period === 'year') return `${today.slice(0, 4)}-01-01`
  return null
}

/** The workouts matching `filter`, newest first. */
export function filterWorkouts(workouts: Workout[], filter: DayFilter, today: string): Workout[] {
  const { plans, period, exerciseId } = filter
  const start = periodStart(period, today)
  return sortWorkouts(
    workouts.filter(
      (w) =>
        (plans.size === 0 || plans.has(w.dayId)) &&
        (start === null || w.date >= start) &&
        (exerciseId === null || w.entries.some((e) => e.exerciseId === exerciseId && e.sets.length > 0)),
    ),
  )
}

/**
 * `filter` without plans and exercises that are gone from the diary, which
 * could no longer be seen or switched off in the menu.
 */
export function knownFilter(diary: Diary, filter: DayFilter): DayFilter {
  const { plans, exerciseId } = filter
  return {
    ...filter,
    plans: new Set(dayFilters(diary).flatMap(({ id }) => (plans.has(id) ? [id] : []))),
    exerciseId: exerciseChoices(diary).some((c) => c.id === exerciseId) ? exerciseId : null,
  }
}

/** The name of everything chosen in `filter`, e.g. ["Push", "3 months"]; empty = no filter. */
export function filterLabels(diary: Diary, filter: DayFilter): string[] {
  return [
    ...dayFilters(diary).filter((p) => filter.plans.has(p.id)),
    ...PERIODS.filter((p) => p.id === filter.period && p.id !== 'all').map((p) => ({ name: p.label })),
    ...exerciseChoices(diary).filter((e) => e.id === filter.exerciseId),
  ].map((x) => x.name)
}
