import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import './App.css'
import { AppHeader } from './components/AppHeader'
import { BackupDialog } from './components/BackupDialog'
import { DayEditor } from './components/DayEditor'
import { DaysScreen } from './components/DaysScreen'
import { Dialog } from './components/Dialog'
import { ExerciseStatsScreen } from './components/ExerciseStatsScreen'
import { ExercisesScreen } from './components/ExercisesScreen'
import { ExerciseView } from './components/ExerciseView'
import { HomeScreen } from './components/HomeScreen'
import { LoadErrorScreen } from './components/LoadErrorScreen'
import { NavBar } from './components/NavBar'
import { PageTabs } from './components/PageTabs'
import { PlanChooser } from './components/PlanChooser'
import { PlanStatsScreen } from './components/PlanStatsScreen'
import { TAB_LABELS, type Tab } from './components/tabs'
import { WeightStatsScreen } from './components/WeightStatsScreen'
import { WorkoutRunner } from './components/WorkoutRunner'
import {
  DEFAULT_REP_RANGE,
  deleteDay,
  deleteExercise,
  deleteWorkout,
  editWorkout,
  finishWorkout,
  localDate,
  newId,
  NO_FILTER,
  planExerciseIds,
  saveDay,
  saveExercise,
  savePlanFromWorkout,
  saveWorkout,
  startWithoutPlan,
  startWorkout,
  withoutPlan,
  type ActiveWorkout,
  type DayFilter,
  type Exercise,
  type RepRange,
  type Span,
  type TrainingDay,
} from './diary'
import { useDiary } from './hooks/useDiary'
import { useSwipe } from './hooks/useSwipe'
import { exportDiary, LocalStorageDiaryRepository, type DiaryRepository } from './storage'
import { downloadText } from './ui/download'
import { formatDate } from './ui/format'

/** Everything external is injectable so tests can run the real UI in memory. */
export interface AppProps {
  repo?: DiaryRepository
  now?: () => Date
}

type View =
  | { name: 'home' }
  | { name: 'run' }
  | { name: 'exercises' }
  | { name: 'exercise'; id: string }
  | { name: 'days' }
  /**
   * `back` is where Save and Cancel return to. A new plan can be made out of
   * the tracked training day `fromWorkout`.
   */
  | { name: 'day'; id: string | null; back: View; fromWorkout?: string }
  | { name: 'exercise-stats' }
  | { name: 'plan-stats' }
  | { name: 'weight-stats' }

/**
 * Each tab's main screens, in the order of its glass menu at the top of the
 * page. Tapping the tab opens the first; holding it offers them all.
 */
const PAGES: Record<Tab, { view: View; label: string }[]> = {
  home: [{ view: { name: 'home' }, label: 'Training days' }],
  library: [
    { view: { name: 'exercises' }, label: 'Exercises' },
    { view: { name: 'days' }, label: 'Plans' },
  ],
  stats: [
    { view: { name: 'exercise-stats' }, label: 'Exercises' },
    { view: { name: 'plan-stats' }, label: 'Plans' },
    { view: { name: 'weight-stats' }, label: 'Body weight' },
  ],
}
const TAB_ORDER = Object.keys(PAGES) as Tab[]
/** Every main screen, tab by tab: swiping steps through them in this order. */
const MAIN_VIEWS = TAB_ORDER.flatMap((tab) => PAGES[tab].map((p) => p.view))

const TAB_OF: Record<View['name'], Tab> = {
  home: 'home',
  run: 'home',
  exercises: 'library',
  exercise: 'library',
  days: 'library',
  day: 'library',
  'exercise-stats': 'stats',
  'plan-stats': 'stats',
  'weight-stats': 'stats',
}

// --- page transitions ------------------------------------------------------

/** How a page change animates; see `.page[data-motion]` in App.css. */
type Motion = 'forward' | 'back' | 'next-tab' | 'prev-tab' | 'fade'

/** 0 = a tab's main screen, 1 = a screen opened from it. */
const DEPTH: Record<View['name'], number> = {
  home: 0,
  exercises: 0,
  days: 0,
  run: 1,
  exercise: 1,
  day: 1,
  'exercise-stats': 0,
  'plan-stats': 0,
  'weight-stats': 0,
}

/** Where a screen is in `MAIN_VIEWS`; an opened screen counts as its tab's first. */
function orderOf(view: View): number {
  const name = DEPTH[view.name] === 0 ? view.name : PAGES[TAB_OF[view.name]][0].view.name
  return MAIN_VIEWS.findIndex((v) => v.name === name)
}

/** Opening a screen slides in from the right, going back from the left, and
 * switching tabs or pages slides towards their side of the bar or menu. */
function motionBetween(from: View, to: View): Motion {
  const deeper = DEPTH[to.name] - DEPTH[from.name]
  if (deeper > 0) return 'forward'
  if (deeper < 0 && TAB_OF[to.name] === TAB_OF[from.name]) return 'back'
  const step = orderOf(to) - orderOf(from)
  return step > 0 ? 'next-tab' : step < 0 ? 'prev-tab' : 'fade'
}

/** How long a notification shows before it fades away (ms). */
export const TOAST_MS = 3000

/** Identifies a screen for remembering its scroll position. */
const scrollKey = (v: View) => ('id' in v && v.id ? `${v.name}:${v.id}` : v.name)

function App({ repo: repoProp, now = () => new Date() }: AppProps) {
  const [repo] = useState<DiaryRepository>(() => repoProp ?? new LocalStorageDiaryRepository())
  const { diary, active, loadError, update, setActive } = useDiary(repo)
  // `seq` changes on every navigation and keys the page, so its entry
  // animation plays again.
  const [nav, setNav] = useState<{ view: View; motion: Motion; seq: number }>({
    view: { name: 'home' },
    motion: 'fade',
    seq: 0,
  })
  const view = nav.view
  const scrollPositions = useRef(new Map<string, number>())
  const [filter, setFilter] = useState<DayFilter>(NO_FILTER)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [backupOpen, setBackupOpen] = useState(false)
  /** The training day just finished without a plan, while asking to make one of it. */
  const [planOffer, setPlanOffer] = useState<string | null>(null)
  // Choices on the Stats pages, kept while moving around the app.
  const [stats, setStats] = useState({
    exerciseId: null as string | null,
    reps: DEFAULT_REP_RANGE as RepRange,
    exerciseSpan: 'all' as Span,
    weightSpan: '3m' as Span,
    average: true,
  })
  const changeStats = (changes: Partial<typeof stats>) => setStats((cur) => ({ ...cur, ...changes }))
  // A short notification ("Saved Push"); `seq` restarts it when a new one
  // replaces one still showing.
  const [toast, setToast] = useState<{ text: string; seq: number } | null>(null)

  // Opened screens start at the top; going back or switching tabs returns to
  // where that screen was left.
  useLayoutEffect(() => {
    const y = nav.motion === 'forward' ? 0 : (scrollPositions.current.get(scrollKey(nav.view)) ?? 0)
    window.scrollTo(0, y)
  }, [nav])

  function navigate(next: View) {
    scrollPositions.current.set(scrollKey(view), window.scrollY)
    setNav((cur) => ({ view: next, motion: motionBetween(cur.view, next), seq: cur.seq + 1 }))
  }

  function selectTab(tab: Tab) {
    navigate(PAGES[tab][0].view)
  }

  function notify(text: string) {
    setToast((cur) => ({ text, seq: (cur?.seq ?? 0) + 1 }))
  }

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  // On a main screen, swiping across it moves to the neighbouring one (the
  // next page of the tab, or the next tab).
  const swipe = useSwipe((step) => {
    const next = MAIN_VIEWS[orderOf(view) + step]
    if (next) navigate(next)
  })

  if (loadError) return <LoadErrorScreen error={loadError} today={localDate(now())} />
  if (!diary) return <p className="notice loading">Loading…</p>

  /** Create and store a new exercise (from a picker), returning it right away. */
  function createExercise(name: string): Exercise {
    const exercise = { id: newId(), name: name.trim() }
    void update((d) => saveExercise(d, exercise))
    return exercise
  }

  // --- workouts ------------------------------------------------------------

  function track(started: ActiveWorkout) {
    void setActive(started)
    navigate({ name: 'run' })
  }

  function handleStart(dayId: string) {
    const day = diary?.days.find((d) => d.id === dayId)
    if (day && diary) track(startWorkout(day, diary, now()))
  }

  function handleFinish() {
    if (!active || !diary) return
    const workout = finishWorkout(active)
    void update((d) => saveWorkout(d, workout))
    void setActive(null)
    notify(`Saved ${withoutPlan(workout) ? 'training day' : workout.dayName} (${formatDate(workout.date)}).`)
    // Show what was just saved.
    setExpanded((cur) => new Set(cur).add(workout.id))
    navigate({ name: 'home' })
    if (!active.editing && withoutPlan(workout) && planExerciseIds(workout, diary.exercises).length > 0) {
      setPlanOffer(workout.id)
    }
  }

  function makePlan(workoutId: string) {
    setPlanOffer(null)
    navigate({ name: 'day', id: null, back: { name: 'home' }, fromWorkout: workoutId })
  }

  function handleLeave() {
    // Nothing to come back to if a finished training day was opened for editing
    // but not changed.
    if (active?.editing) {
      const saved = diary?.workouts.find((w) => w.id === active.workout.id)
      if (JSON.stringify(saved) === JSON.stringify(active.workout)) void setActive(null)
    }
    navigate({ name: 'home' })
  }

  function handleDiscard() {
    if (!active) return
    void setActive(null)
    navigate({ name: 'home' })
  }

  // --- training days -------------------------------------------------------

  function handleSaveDay(day: TrainingDay, back: View, fromWorkout?: string) {
    void update((d) => (fromWorkout ? savePlanFromWorkout(d, day, fromWorkout) : saveDay(d, day)))
    // The training day moves to the new plan; the filter could hide it.
    if (fromWorkout) setFilter(NO_FILTER)
    notify(`Saved ${day.name}.`)
    navigate(back)
  }

  // --- screens -------------------------------------------------------------

  function renderScreen(d: NonNullable<typeof diary>): ReactNode {
    if (view.name === 'run' && active) {
      return (
        <WorkoutRunner
          active={active}
          diary={d}
          onChange={(next) => void setActive(next)}
          onFinish={handleFinish}
          onLeave={handleLeave}
          onDiscard={handleDiscard}
          createExercise={createExercise}
        />
      )
    }
    if (view.name === 'exercise') {
      const exercise = d.exercises.find((e) => e.id === view.id)
      if (exercise) {
        return (
          <ExerciseView
            key={exercise.id}
            exercise={exercise}
            diary={d}
            onBack={() => navigate({ name: 'exercises' })}
            onSave={(changes) => void update((x) => saveExercise(x, { ...exercise, ...changes }))}
            onDelete={() => {
              void update((x) => deleteExercise(x, exercise.id))
              notify(`Deleted ${exercise.name}.`)
              navigate({ name: 'exercises' })
            }}
            onShowStats={() => {
              changeStats({ exerciseId: exercise.id })
              navigate({ name: 'exercise-stats' })
            }}
          />
        )
      }
    }
    if (view.name === 'exercises' || view.name === 'exercise') {
      return (
        <ExercisesScreen
          diary={d}
          onAdd={(name) => void update((x) => saveExercise(x, { id: newId(), name }))}
          onOpen={(id) => navigate({ name: 'exercise', id })}
        />
      )
    }
    if (view.name === 'day') {
      const day = view.id ? (d.days.find((x) => x.id === view.id) ?? null) : null
      const source = d.workouts.find((w) => w.id === view.fromWorkout)
      return (
        <DayEditor
          key={view.id ?? view.fromWorkout ?? 'new'}
          day={day}
          initialExerciseIds={source && planExerciseIds(source, d.exercises)}
          diary={d}
          onSave={(saved) => handleSaveDay(saved, view.back, view.fromWorkout)}
          onDelete={
            day
              ? () => {
                  void update((x) => deleteDay(x, day.id))
                  notify(`Deleted ${day.name}.`)
                  navigate({ name: 'days' })
                }
              : undefined
          }
          onCancel={() => navigate(view.back)}
          createExercise={createExercise}
        />
      )
    }
    const today = localDate(now())
    if (view.name === 'exercise-stats') {
      return (
        <ExerciseStatsScreen
          diary={d}
          today={today}
          exerciseId={stats.exerciseId}
          onExerciseChange={(exerciseId) => changeStats({ exerciseId })}
          range={stats.reps}
          onRangeChange={(reps) => changeStats({ reps })}
          span={stats.exerciseSpan}
          onSpanChange={(exerciseSpan) => changeStats({ exerciseSpan })}
        />
      )
    }
    if (view.name === 'plan-stats') return <PlanStatsScreen diary={d} today={today} />
    if (view.name === 'weight-stats') {
      return (
        <WeightStatsScreen
          diary={d}
          today={today}
          span={stats.weightSpan}
          onSpanChange={(weightSpan) => changeStats({ weightSpan })}
          showAverage={stats.average}
          onShowAverageChange={(average) => changeStats({ average })}
        />
      )
    }
    if (view.name === 'days') {
      return (
        <DaysScreen
          diary={d}
          onAdd={() => navigate({ name: 'day', id: null, back: view })}
          onEdit={(id) => navigate({ name: 'day', id, back: view })}
        />
      )
    }
    return (
      <HomeScreen
        diary={d}
        active={active}
        today={today}
        filter={filter}
        onFilterChange={setFilter}
        expanded={expanded}
        onExpandedChange={setExpanded}
        onEditWorkout={(id) => {
          const workout = d.workouts.find((w) => w.id === id)
          if (!workout || active) return
          void setActive(editWorkout(workout))
          navigate({ name: 'run' })
        }}
        onMakePlan={makePlan}
        onDeleteWorkout={(id) => {
          void update((x) => deleteWorkout(x, id))
          setExpanded((cur) => new Set([...cur].filter((x) => x !== id)))
          notify('Training day deleted.')
        }}
        onCreateDay={() => navigate({ name: 'day', id: null, back: { name: 'home' } })}
      />
    )
  }

  // Full-screen flows hide the tab bar so a stray tap can't leave them.
  const focused = (view.name === 'run' && active !== null) || view.name === 'day'
  const tab = TAB_OF[view.name]
  const pages = PAGES[tab]

  return (
    <div className={focused ? 'app' : 'app has-tab-bar'}>
      <div className="status-cap" aria-hidden="true" />
      {/* + asks which plan to track (or none). With a training day in progress
          it is a Resume button, which can also start a new one instead. */}
      {!focused && (
        <AppHeader
          active={active}
          onResume={() => navigate({ name: 'run' })}
          chooser={
            <PlanChooser
              days={diary.days}
              onChoose={handleStart}
              onWithoutPlan={() => track(startWithoutPlan(diary, now()))}
            />
          }
          onBackup={() => setBackupOpen(true)}
        />
      )}

      {/* Floats over the top right and fades out; a tap dismisses it early. */}
      {toast && (
        <p
          key={toast.seq}
          className="toast"
          role="status"
          style={{ '--toast-ms': `${TOAST_MS}ms` } as CSSProperties}
          onClick={() => setToast(null)}
        >
          {toast.text}
        </p>
      )}

      <main {...(DEPTH[view.name] === 0 ? swipe : {})}>
        {DEPTH[view.name] === 0 && pages.length > 1 && (
          <PageTabs
            key={tab}
            label={TAB_LABELS[tab]}
            pages={pages.map((p) => ({ id: p.view.name, label: p.label }))}
            current={view.name}
            onSelect={(name) => navigate(pages.find((p) => p.view.name === name)!.view)}
          />
        )}
        <div key={nav.seq} className="page" data-motion={nav.motion}>
          {renderScreen(diary)}
        </div>
      </main>

      {!focused && (
        <NavBar
          tab={tab}
          onSelect={selectTab}
          pages={Object.fromEntries(
            TAB_ORDER.filter((t) => PAGES[t].length > 1).map((t) => [
              t,
              PAGES[t].map((p) => ({ label: p.label, onSelect: () => navigate(p.view) })),
            ]),
          )}
        />
      )}

      {planOffer && (
        <Dialog title="Make a plan from this training?" onClose={() => setPlanOffer(null)}>
          <p>The plan starts out with today’s exercises. You can also do this later from the training day’s ⋯ menu.</p>
          <div className="dialog-actions">
            <button type="button" onClick={() => setPlanOffer(null)}>
              Not now
            </button>
            <button type="button" className="primary" onClick={() => makePlan(planOffer)}>
              Make a plan
            </button>
          </div>
        </Dialog>
      )}

      {backupOpen && (
        <BackupDialog
          diary={diary}
          onExport={() =>
            downloadText(`training-diary-${localDate(now())}.json`, exportDiary(diary))
          }
          onRestore={(restored) => {
            void update(() => restored)
            setBackupOpen(false)
            setFilter(NO_FILTER)
            notify('Backup restored.')
          }}
          onClose={() => setBackupOpen(false)}
        />
      )}
    </div>
  )
}

export default App
