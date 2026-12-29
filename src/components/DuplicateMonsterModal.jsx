import { useId, useState } from 'react'
import { MONSTER_COLORS } from '../utils/monsterColors.js'
import Modal from './Modal.jsx'
import './DuplicateMonsterModal.css'

// Copies a monster or an ally. Picking a color creates the copy right away, so
// the optional initiative sits above the colors and has to be filled in first.
export default function DuplicateMonsterModal({ monster, onSelectColor, onClose }) {
  const titleId = useId()
  const initiativeId = useId()
  const [initiative, setInitiative] = useState('')
  if (!monster) return null

  const isAlly = monster.type === 'ally'
  const select = color => onSelectColor(color, initiative)

  return (
    <Modal
      onClose={onClose}
      labelledBy={titleId}
      className="modal-box"
    >
        <h2 id={titleId} className="modal-title">
          {isAlly ? 'Verbündeten duplizieren' : 'Monster duplizieren'}
        </h2>

        <div className="dup-initiative-field">
          <label className="field-label" htmlFor={initiativeId}>Initiative (optional)</label>
          <input
            id={initiativeId}
            type="number"
            inputMode="numeric"
            min="1"
            value={initiative}
            onChange={e => setInitiative(e.target.value)}
            placeholder={String(monster.initiative ?? '')}
            className="field"
          />
          <span className="field-label">Leer lassen: wie das Original</span>
        </div>

        <p className="modal-text">
          Wähle die neue Farbe für den Farbring von <strong>{monster.name}</strong>:
        </p>

        <div className="dup-color-grid">
          {MONSTER_COLORS.map(color => {
            const isSameAsOriginal = monster.color === color.id
            return (
              <button
                key={color.id}
                type="button"
                className={`dup-color-ball ${isSameAsOriginal ? 'dup-color-ball--current' : ''}`}
                style={{
                  backgroundColor: color.hex,
                  borderColor: color.border,
                  color: color.textDark ? '#1a1a1a' : '#ffffff',
                }}
                title={`${color.label}${isSameAsOriginal ? ' (Farbe des Originals)' : ''}`}
                onClick={() => select(color.id)}
              >
                {color.label}
              </button>
            )
          })}
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn"
            onClick={() => select(null)}
          >
            Ohne Farbring
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
          >
            Abbrechen
          </button>
        </div>
    </Modal>
  )
}
