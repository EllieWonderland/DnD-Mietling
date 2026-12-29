import { useId, useState } from 'react'
import { makeRoomId } from '../utils/session.js'
import Modal from './Modal.jsx'
import './ResumeCombatDialog.css'
import './SettingsDialog.css'

// Works on a draft: nothing changes until "Speichern", so a mistyped name or
// an accidental ✕ is undone with "Abbrechen".
export default function SettingsDialog({ players, onSave, onClose }) {
  const titleId = useId()
  const [draft, setDraft] = useState(players)
  const complete = draft.length > 0 && draft.every(p => p.name.trim())

  function submit(event) {
    event.preventDefault()
    if (complete) onSave(draft)
  }

  return (
    <Modal
      onClose={onClose}
      labelledBy={titleId}
      overlayClassName="resume-overlay"
      className="resume-box settings-box"
      closeOnBackdrop={false}
    >
      <div id={titleId} className="resume-title">Einstellungen</div>
      <form className="settings-form" onSubmit={submit}>
        <div className="settings-label">Ständige Mitglieder</div>
        {draft.map((p, i) => (
          <div key={p.id} className="settings-row">
            <input
              className="profile-edit-name"
              value={p.name}
              onChange={e => setDraft(draft.map(d => d.id === p.id ? { ...d, name: e.target.value } : d))}
              placeholder="Name"
              aria-label={`Name von Mitglied ${i + 1}`}
              autoFocus={!p.name}
            />
            <button
              type="button"
              className="settings-remove"
              onClick={() => setDraft(draft.filter(d => d.id !== p.id))}
              title="Entfernen"
              aria-label={`${p.name || `Mitglied ${i + 1}`} entfernen`}
            >✕</button>
          </div>
        ))}
        <button
          type="button"
          className="resume-btn resume-btn-ghost"
          onClick={() => setDraft([...draft, { id: makeRoomId(), name: '' }])}
        >
          + Mitglied hinzufügen
        </button>
        {!complete && (
          <div className="settings-hint" role="status">
            {draft.length ? 'Jedes Mitglied braucht einen Namen.' : 'Mindestens ein Mitglied wird gebraucht.'}
          </div>
        )}
        <div className="resume-actions">
          <button type="button" className="resume-btn resume-btn-ghost" onClick={onClose}>Abbrechen</button>
          <button type="submit" className="resume-btn resume-btn-primary" disabled={!complete}>Speichern</button>
        </div>
      </form>
    </Modal>
  )
}
