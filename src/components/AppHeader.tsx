import type { ReactNode } from 'react'
import type { ActiveWorkout } from '../diary'
import { GlassMenu } from './GlassMenu'
import { Icon } from './Icon'
import { ResumeMenu } from './ResumeMenu'

const GEAR = (
  <Icon>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
)
const PLUS = (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
)

interface AppHeaderProps {
  /** The training day in progress or being edited, if any. */
  active: ActiveWorkout | null
  onResume: () => void
  /** The choice of what to track. */
  chooser: ReactNode
  onBackup: () => void
}

/**
 * The title bar: a settings gear on the left (Backup, more settings later),
 * the title in the middle, and the main action (+) on the right, which makes
 * way for a Resume button while a training day is in progress. All are glass
 * buttons that turn into their menu.
 */
export function AppHeader({ active, onResume, chooser, onBackup }: AppHeaderProps) {
  return (
    <header className="app-header">
      <GlassMenu label="Settings" icon={GEAR} title="Settings" role="menu" side="left">
        {(close) => (
          <button
            type="button"
            role="menuitem"
            className="glass-item"
            onClick={() => {
              close()
              onBackup()
            }}
          >
            <Icon>
              <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
            </Icon>
            <span className="row-main">
              <span className="row-title">Backup</span>
              <span className="row-sub">Export or restore your diary</span>
            </span>
          </button>
        )}
      </GlassMenu>
      <h1>Training Diary</h1>
      {active ? (
        <GlassMenu
          key="resume"
          label={active.editing ? 'Resume editing' : 'Resume training day'}
          icon="Resume"
          buttonClass="pill"
          tone="accent"
          title={active.editing ? 'Editing a training day' : 'Training day in progress'}
          role="dialog"
          side="right"
        >
          {() => <ResumeMenu active={active} onResume={onResume} chooser={chooser} />}
        </GlassMenu>
      ) : (
        <GlassMenu
          key="add"
          label="Track a training day"
          icon={PLUS}
          tone="tint"
          title="Which plan?"
          role="dialog"
          side="right"
        >
          {() => chooser}
        </GlassMenu>
      )}
    </header>
  )
}
