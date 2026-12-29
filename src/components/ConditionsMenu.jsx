import { useId } from 'react'
import Modal from './Modal.jsx'
import './ConditionsMenu.css'

const ALL_CONDITIONS = [
  'Blinded', 'Charmed', 'Deafened', 'Exhaustion', 'Frightened', 'Grappled',
  'Incapacitated', 'Invisible', 'Paralyzed', 'Petrified', 'Poisoned',
  'Prone', 'Restrained', 'Stunned', 'Unconscious', 'Laughing',
]

const DE_NAMES = {
  Blinded: 'Blind', Charmed: 'Bezaubert', Deafened: 'Taub',
  Exhaustion: 'Erschöpfung', Frightened: 'Verängstigt', Grappled: 'Gepackt',
  Incapacitated: 'Kampfunfähig', Invisible: 'Unsichtbar', Paralyzed: 'Paralysiert',
  Petrified: 'Versteinert', Poisoned: 'Vergiftet', Prone: 'Liegend',
  Restrained: 'Festgesetzt', Stunned: 'Betäubt', Unconscious: 'Bewusstlos',
  Laughing: 'Lachend',
}

export default function ConditionsMenu({ conditions, onToggle, onSetExhaustionLevel, onClose }) {
  const titleId = useId()
  const active = name => conditions.some(c => c.name === name)
  const exhaustionCond = conditions.find(c => c.name === 'Exhaustion')
  const exLevel = exhaustionCond?.level || 0

  return (
    <Modal
      onClose={onClose}
      labelledBy={titleId}
      className="modal-box"
    >
        <div id={titleId} className="modal-title">Zustände</div>
        <div className="conditions-grid">
          {ALL_CONDITIONS.map(cond => (
            <div key={cond} className={cond === 'Exhaustion' && active(cond) ? 'exhaustion-cell' : undefined}>
              <button
                className={`btn${active(cond) ? ' condition-active' : ''}`}
                onClick={() => onToggle(cond)}
                aria-pressed={active(cond)}
              >
                {DE_NAMES[cond]}
              </button>
              {cond === 'Exhaustion' && active(cond) && (
                <div className="exhaustion-level-row">
                  {[1, 2, 3, 4, 5].map(lv => (
                    <button
                      key={lv}
                      className={`btn${exLevel === lv ? ' condition-active' : ''}`}
                      onClick={() => onSetExhaustionLevel(lv)}
                      title={`Level ${lv}: -${lv * 2} auf d20`}
                    >
                      {lv}
                    </button>
                  ))}
                  <span className="ex-malus">−{exLevel * 2} auf d20</span>
                </div>
              )}
            </div>
          ))}
        </div>
        <button className="btn" onClick={onClose}>Schließen</button>
    </Modal>
  )
}
