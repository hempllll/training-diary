import { describe, expect, it } from 'vitest'
import { filterLabels, filterWorkouts, knownFilter, NO_FILTER, periodStart, type DayFilter, type Diary, type Workout } from '..'

const TODAY = '2026-10-27'

const workout = (id: string, dayId: string, date: string, exerciseIds: string[] = [], hour = '10'): Workout => ({
  id,
  dayId,
  dayName: dayId.toUpperCase(),
  date,
  startedAt: `${date}T${hour}:00:00Z`,
  entries: exerciseIds.map((exerciseId) => ({ exerciseId, exerciseName: exerciseId, sets: [{ weight: 50, reps: 10 }] })),
})

const diary: Diary = {
  exercises: [{ id: 'bench', name: 'Bench press' }],
  days: [
    { id: 'push', name: 'Push', exerciseIds: ['bench'] },
    { id: 'pull', name: 'Pull', exerciseIds: [] },
  ],
  workouts: [
    workout('w1', 'push', '2026-09-30', ['bench']),
    workout('w2', 'pull', '2026-10-22', ['bench']),
    workout('w3', 'push', '2026-10-22', [], '18'),
    workout('w4', 'legs', '2026-09-29'), // its day was deleted
    workout('w5', 'push', '2025-12-31', ['bench']),
  ],
}

const shown = (filter: Partial<DayFilter>) =>
  filterWorkouts(diary.workouts, { ...NO_FILTER, ...filter }, TODAY).map((w) => w.id)

describe('filterWorkouts', () => {
  it('sorts newest first, later start first on the same date', () => {
    expect(shown({})).toEqual(['w3', 'w2', 'w1', 'w4', 'w5'])
  })

  it('keeps only the chosen plans', () => {
    expect(shown({ plans: new Set(['push']) })).toEqual(['w3', 'w1', 'w5'])
    expect(shown({ plans: new Set(['pull', 'legs']) })).toEqual(['w2', 'w4'])
  })

  it('keeps only days inside the period', () => {
    expect(periodStart('4w', TODAY)).toBe('2026-09-30')
    expect(periodStart('3m', TODAY)).toBe('2026-07-27')
    expect(shown({ period: '4w' })).toEqual(['w3', 'w2', 'w1'])
    expect(shown({ period: 'year' })).toEqual(['w3', 'w2', 'w1', 'w4'])
  })

  it('keeps only days with the exercise, whatever the plan, and combines all parts', () => {
    expect(shown({ exerciseId: 'bench' })).toEqual(['w2', 'w1', 'w5'])
    expect(shown({ exerciseId: 'bench', plans: new Set(['push']), period: 'year' })).toEqual(['w1'])
  })
})

describe('filterLabels', () => {
  it('names everything chosen', () => {
    expect(filterLabels(diary, NO_FILTER)).toEqual([])
    expect(filterLabels(diary, { plans: new Set(['pull', 'push']), period: '3m', exerciseId: 'bench' })).toEqual([
      'Push',
      'Pull',
      '3 months',
      'Bench press',
    ])
  })
})

describe('knownFilter', () => {
  it('drops plans and exercises no longer in the diary', () => {
    const filter: DayFilter = { plans: new Set(['push', 'gone']), period: '4w', exerciseId: 'gone' }
    expect(knownFilter(diary, filter)).toEqual({ plans: new Set(['push']), period: '4w', exerciseId: null })
  })
})
