import { useState } from 'react'
import { GlassMenu } from './GlassMenu'
import { Icon } from './Icon'

const TRASH = (
  <path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
)

interface WorkoutMenuProps {
  /** Names the training day for screen readers, e.g. "Push, Tue 27 Oct". */
  label: string
  /** Editing is unavailable while another training day is being tracked. */
  canEdit: boolean
  onEdit: () => void
  /** Make a plan out of the training day; not offered when missing. */
  onMakePlan?: () => void
  onDelete: () => void
}

/**
 * A round ⋯ button on an opened training day card. It turns into a menu with
 * Edit, Make a plan (if offered) and Delete, which asks once more before
 * deleting.
 */
export function WorkoutMenu(props: WorkoutMenuProps) {
  return (
    <div className="workout-menu">
      <GlassMenu
        label={`More for ${props.label}`}
        icon={
          <Icon>
            <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" strokeWidth={3} />
          </Icon>
        }
        buttonClass="more"
        title={props.label}
        role="menu"
        side="right"
        floating
      >
        {(close) => <Actions {...props} close={close} />}
      </GlassMenu>
    </div>
  )
}

function Actions({ canEdit, onEdit, onMakePlan, onDelete, close }: WorkoutMenuProps & { close: () => void }) {
  const [confirming, setConfirming] = useState(false)
  return confirming ? (
    <>
      <p className="menu-note">Delete this training day?</p>
      <button type="button" role="menuitem" className="glass-item danger-item" onClick={onDelete}>
        <Icon>{TRASH}</Icon>
        Delete
      </button>
      <button type="button" role="menuitem" className="glass-item" onClick={() => setConfirming(false)}>
        Cancel
      </button>
    </>
  ) : (
    <>
      <button
        type="button"
        role="menuitem"
        className="glass-item"
        disabled={!canEdit}
        onClick={() => {
          close()
          onEdit()
        }}
      >
        <Icon>
          <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />
        </Icon>
        Edit
      </button>
      {onMakePlan && (
        <button
          type="button"
          role="menuitem"
          className="glass-item"
          disabled={!canEdit}
          onClick={() => {
            close()
            onMakePlan()
          }}
        >
          <Icon>
            <path d="M4 6h16M4 12h9M4 18h9M18 12v7M14.5 15.5h7" />
          </Icon>
          Make a plan
        </button>
      )}
      {!canEdit && <p className="menu-note">Finish the training day in progress to edit this one.</p>}
      <button type="button" role="menuitem" className="glass-item danger-item" onClick={() => setConfirming(true)}>
        <Icon>{TRASH}</Icon>
        Delete…
      </button>
    </>
  )
}
