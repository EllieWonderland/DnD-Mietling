import { useId, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { makeRoomId } from '../utils/session.js'
import Modal from './Modal.jsx'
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
      className="modal-box"
      closeOnBackdrop={false}
    >
      <div id={titleId} className="modal-title">Einstellungen</div>
      <form className="settings-form" onSubmit={submit}>
        <div className="field-label">Ständige Mitglieder</div>
        {draft.map((p, i) => (
          <div key={p.id} className="settings-row">
            <input
              className="field"
              value={p.name}
              onChange={e => setDraft(draft.map(d => d.id === p.id ? { ...d, name: e.target.value } : d))}
              placeholder="Name"
              aria-label={`Name von Mitglied ${i + 1}`}
              autoFocus={!p.name}
            />
            <button
              type="button"
              className="btn btn-icon btn-ghost"
              onClick={() => setDraft(draft.filter(d => d.id !== p.id))}
              title="Entfernen"
              aria-label={`${p.name || `Mitglied ${i + 1}`} entfernen`}
            ><X aria-hidden="true" /></button>
          </div>
        ))}
        <button
          type="button"
          className="btn"
          onClick={() => setDraft([...draft, { id: makeRoomId(), name: '' }])}
        >
          <Plus aria-hidden="true" /> Mitglied hinzufügen
        </button>
        {!complete && (
          <div className="field-label" role="status">
            {draft.length ? 'Jedes Mitglied braucht einen Namen.' : 'Mindestens ein Mitglied wird gebraucht.'}
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Abbrechen</button>
          <button type="submit" className="btn btn-primary" disabled={!complete}>Speichern</button>
        </div>
      </form>
    </Modal>
  )
}
