import { useId } from 'react'
import Modal from './Modal.jsx'

// Ending a combat clears its autosave, so the header button only asks. Cancel
// comes first so it gets the initial focus — a stray Enter keeps the fight.
export default function EndCombatDialog({ round, onConfirm, onCancel }) {
  const titleId = useId()

  return (
    <Modal
      onClose={onCancel}
      labelledBy={titleId}
      className="modal-box"
    >
      <div id={titleId} className="modal-title">Kampf beenden?</div>
      <div className="modal-text">
        Der Kampf in Runde {round} wird beendet und lässt sich danach nicht fortsetzen.
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onCancel}>
          Abbrechen
        </button>
        <button className="btn btn-danger" onClick={onConfirm}>
          Kampf beenden
        </button>
      </div>
    </Modal>
  )
}
