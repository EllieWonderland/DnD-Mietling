import { useState, useRef, useEffect, useId } from 'react'
import {
  ArrowDownToLine, Ban, BatteryLow, Check, ChevronDown, ChevronUp, CircleDot, Copy, Droplet, EarOff, EyeOff,
  Feather, FlaskConical, Focus, Frown, Ghost, Hand, Heart, HeartPulse, Laugh, Link, Minus,
  Moon, Mountain, Orbit, Pencil, Plus, Skull, Sun, VenetianMask, X, Zap,
} from 'lucide-react'
import ConditionsMenu from './ConditionsMenu.jsx'
import Modal from './Modal.jsx'
import ColorPicker from './ColorPicker.jsx'
import { getMonsterColor } from '../utils/monsterColors.js'
import './ParticipantCard.css'

const CONDITION_DATA = {
  Blinded: { Icon: EyeOff, label: 'Blind' },
  Charmed: { Icon: Heart, label: 'Bezaubert' },
  Deafened: { Icon: EarOff, label: 'Taub' },
  Exhaustion: { Icon: BatteryLow, label: 'Erschöpfung' },
  Frightened: { Icon: Frown, label: 'Verängstigt' },
  Grappled: { Icon: Hand, label: 'Gepackt' },
  Incapacitated: { Icon: Ban, label: 'Kampfunfähig' },
  Invisible: { Icon: Ghost, label: 'Unsichtbar' },
  Paralyzed: { Icon: Zap, label: 'Paralysiert' },
  Petrified: { Icon: Mountain, label: 'Versteinert' },
  Poisoned: { Icon: FlaskConical, label: 'Vergiftet' },
  Prone: { Icon: ArrowDownToLine, label: 'Liegend' },
  Restrained: { Icon: Link, label: 'Festgesetzt' },
  Stunned: { Icon: Orbit, label: 'Betäubt' },
  Unconscious: { Icon: Moon, label: 'Bewusstlos' },
  Laughing: { Icon: Laugh, label: 'Lachend' },
}

// Status toggles on the card. Concentration and blessing stay with the
// players — whether an NPC concentrates or is blessed only the DM knows.
const STATUS_TOGGLES = [
  { key: 'concentration', Icon: Focus, label: 'Konzentration', playerOnly: true },
  { key: 'hidden', Icon: VenetianMask, label: 'Versteckt', title: 'Verstecken umschalten' },
  { key: 'blessed', Icon: Sun, label: 'Gesegnet', title: 'Gesegnet / Guidance umschalten', playerOnly: true },
  { key: 'flying', Icon: Feather, label: 'Fliegend', title: 'Fliegend umschalten' },
]

// One chip row for every card type, so players, allies and monsters can no
// longer drift apart (the exhaustion level used to show on players only).
function ConditionChips({ p, displayOnly, onUpdate, onConcClick, onRemoveCondition, onAddCondition, children }) {
  const toggles = STATUS_TOGGLES.filter(t => p.type === 'player' || !t.playerOnly)
  return (
    <div className="card-chips-row">
      {toggles.map(t => displayOnly ? (
        p[t.key] && <span key={t.key} className="status-chip chip-active"><t.Icon aria-hidden="true" />{t.label}</span>
      ) : (
        <button
          key={t.key}
          className={`status-chip${p[t.key] ? ' chip-active' : ''}`}
          onClick={t.key === 'concentration' ? onConcClick : () => onUpdate({ [t.key]: !p[t.key] })}
          title={t.key === 'concentration'
            ? (p.concentration ? 'Konzentration aktiv, tippen für DC-Check' : 'Konzentration aktivieren')
            : t.title}
          aria-pressed={!!p[t.key]}
        >
          <t.Icon aria-hidden="true" />{t.label}
        </button>
      ))}

      {p.type === 'monster' && p.bloodied && (
        <span className="status-chip chip-bloodied" title="Verwundet">
          <Droplet aria-hidden="true" />Verwundet
        </span>
      )}

      {p.conditions && p.conditions.map(c => {
        const info = CONDITION_DATA[c.name] || { Icon: CircleDot, label: c.name }
        return (
          <span key={c.name} className="status-chip chip-condition" title={info.label}>
            <info.Icon aria-hidden="true" />
            <span>{info.label}{c.name === 'Exhaustion' && c.level ? ` ${c.level} (−${c.level * 2})` : ''}</span>
            {!displayOnly && (
              <button
                className="chip-remove-btn"
                onClick={() => onRemoveCondition(c.name)}
                title={`${info.label} entfernen`}
                aria-label={`${info.label} bei ${p.name} entfernen`}
              ><X aria-hidden="true" /></button>
            )}
          </span>
        )
      })}

      {!displayOnly && (
        <button
          className="status-chip"
          onClick={onAddCondition}
          title="Zustand hinzufügen"
          aria-label={`Zustand für ${p.name} hinzufügen`}
        >
          <Plus aria-hidden="true" />Zustand
        </button>
      )}
      {children}
    </div>
  )
}

// Three circles each for successes and failures, plus the way out by hand.
function DeathSaves({ p, displayOnly, onToggle, onStabilize }) {
  const groups = [
    { type: 'success', label: 'Rettung', count: p.deathSaves?.successes || 0, verb: 'gelungen' },
    { type: 'failure', label: 'Misserfolg', count: p.deathSaves?.failures || 0, verb: 'misslungen' },
  ]
  return (
    <div className="death-saves-row">
      {groups.map(g => (
        <div key={g.type} className="ds-group">
          <span className="ds-label">{g.label}</span>
          <div className="ds-circles">
            {[0, 1, 2].map(i => (
              <button
                key={i}
                className={`ds-circle ds-circle-${g.type}${g.count > i ? ' ds-filled' : ''}`}
                onClick={!displayOnly ? () => onToggle(g.type, i) : undefined}
                aria-label={`Rettungswurf ${i + 1} von ${p.name} ${g.verb}`}
                aria-pressed={g.count > i}
              />
            ))}
          </div>
        </div>
      ))}
      {!displayOnly && (
        <button
          className="btn"
          title="Wieder stabil"
          onClick={onStabilize}
        ><HeartPulse aria-hidden="true" /> Stabil</button>
      )}
    </div>
  )
}

// ✕ with its two-tap confirmation; `long` is the labelled variant on a
// fallen card.
function RemoveButton({ name, armed, onClick, long = false }) {
  return (
    <button
      className={`btn ${armed ? 'btn-danger' : long ? 'btn-ghost' : 'btn-icon btn-ghost'}`}
      onClick={onClick}
      title={armed ? 'Nochmal tippen zum Entfernen' : long ? 'Aus der Liste entfernen' : 'Entfernen'}
      aria-label={armed ? `${name} wirklich entfernen` : `${name} entfernen`}
    >{armed ? (long ? 'Wirklich entfernen?' : 'Wirklich?') : <><X aria-hidden="true" />{long && ' Entfernen'}</>}</button>
  )
}

export default function ParticipantCard({
  participant: p, isActive, onUpdate, onKill, onRemove, onDuplicate,
  onMove, canMoveUp = false, canMoveDown = false,
  displayOnly = false,
}) {
  const [showConditions, setShowConditions] = useState(false)
  const [damageInput, setDamageInput] = useState('')
  const [showConcModal, setShowConcModal] = useState(false)
  const [concDmgInput, setConcDmgInput] = useState('')
  const [editMode, setEditMode] = useState(false)
  const [editName, setEditName] = useState('')
  const [editInit, setEditInit] = useState('')
  const [editMaxHp, setEditMaxHp] = useState('')
  const [editColor, setEditColor] = useState(null)
  const [editDamage, setEditDamage] = useState('')
  const [armed, setArmed] = useState(null) // 'remove' | 'kill' | null
  const [saveKillHp, setSaveKillHp] = useState(false)
  const [killHpInput, setKillHpInput] = useState('')
  const confirmTimer = useRef(null)
  const concTitleId = useId()
  const killHpId = useId()
  const killPromptId = useId()
  const killHp = Number(killHpInput)
  const validKillHp = Number.isSafeInteger(killHp) && killHp > 0

  useEffect(() => () => { if (confirmTimer.current) clearTimeout(confirmTimer.current) }, [])

  function enterEdit() {
    setEditName(p.name)
    setEditInit(String(p.initiative))
    setEditMaxHp(String(p.maxHp || 0))
    setEditDamage(String(p.damage || 0))
    setEditColor(p.color || null)
    setEditMode(true)
    setShowConditions(false)
  }

  function confirmEdit() {
    const name = editName.trim() || p.name
    const initiative = Math.max(1, parseInt(editInit) || 1)
    const changes = { name, initiative }
    // Players and allies count their own HP — only monsters keep track here.
    if (p.type === 'monster') {
      const maxHp = Math.max(1, parseInt(editMaxHp) || 1)
      changes.maxHp = maxHp
      if (maxHp !== p.maxHp) changes.maxHpEstimated = false
      // A mistyped damage total is fixed here instead of by deleting the monster.
      const damage = Math.max(0, parseInt(editDamage) || 0)
      changes.damage = damage
      changes.bloodied = maxHp > 0 && damage >= maxHp / 2
    }
    if (p.type !== 'player') changes.color = editColor
    onUpdate(changes)
    setEditMode(false)
  }

  function handleConcClick() {
    if (p.concentration) {
      setShowConcModal(true)
    } else {
      onUpdate({ concentration: true })
    }
  }

  function computeConcDC() {
    const val = parseInt(concDmgInput)
    if (isNaN(val) || val <= 0) return
    const dc = Math.max(10, Math.floor(val / 2))
    onUpdate({}, { name: p.name, damage: val, dc })
    setConcDmgInput('')
    setShowConcModal(false)
  }

  function loseConcentration() {
    onUpdate({ concentration: false })
    setShowConcModal(false)
    setConcDmgInput('')
  }

  function closeConcModal() {
    setShowConcModal(false)
    setConcDmgInput('')
  }

  // sign +1 adds damage, -1 takes it back (mistyped total or healing).
  // Bloodied follows the damage in both directions; with no max HP the manual
  // 🩸 toggle stays untouched.
  function applyDamage(sign = 1) {
    const val = parseInt(damageInput)
    if (isNaN(val) || val <= 0) return
    const newDamage = Math.max(0, (p.damage || 0) + sign * val)
    const bloodied = p.maxHp > 0 ? newDamage >= p.maxHp / 2 : p.bloodied
    onUpdate({ damage: newDamage, bloodied })
    setDamageInput('')
  }

  function startDeathSaves() {
    onUpdate({ dying: true, deathSaves: { successes: 0, failures: 0 } })
  }

  function stabilize() {
    onUpdate({ dying: false, deathSaves: { successes: 0, failures: 0 } })
  }

  function toggleDeathSave(type, index) {
    const ds = p.deathSaves || { successes: 0, failures: 0 }
    if (type === 'success') {
      const newCount = ds.successes === index + 1 ? index : index + 1
      if (newCount >= 3) {
        stabilize()
      } else {
        onUpdate({ deathSaves: { ...ds, successes: newCount } })
      }
    } else {
      const newCount = ds.failures === index + 1 ? index : index + 1
      if (newCount >= 3) {
        // The third failure kills the character — it never deletes them. The
        // card stays on the board, greyed out and marked ☠, and `dead` is what
        // counts as down everywhere else.
        onUpdate({ dead: true, dying: false, deathSaves: { successes: 0, failures: 3 } })
      } else {
        onUpdate({ deathSaves: { ...ds, failures: newCount } })
      }
    }
  }

  // Allies fall like monsters do — one tap, no detour over three failed
  // saves. Unlike a monster the card stays (greyed out, ☠) and can be revived.
  function defeatAlly() {
    onUpdate({ dead: true, dying: false, deathSaves: { successes: 0, failures: 0 } })
  }

  function revive() {
    onUpdate({ dead: false, dying: false, deathSaves: { successes: 0, failures: 0 } })
  }

  // Removal disarms itself after a few seconds. Defeat stays open while the
  // DM decides whether to remember HP and types the chosen value.
  function confirmTwice(action, run) {
    if (confirmTimer.current) clearTimeout(confirmTimer.current)
    if (armed === action) {
      setArmed(null)
      run()
      return
    }
    setArmed(action)
    confirmTimer.current = setTimeout(() => setArmed(null), 4000)
  }

  const requestRemove = () => confirmTwice('remove', onRemove)
  const confirmRemove = armed === 'remove'

  function requestKill() {
    if (confirmTimer.current) clearTimeout(confirmTimer.current)
    if (armed === 'kill') {
      if (saveKillHp && !validKillHp) return
      setArmed(null)
      onKill(saveKillHp ? killHp : null)
      return
    }
    // Damage 0 means nobody counted, so nothing is suggested for saving.
    const damage = p.damage > 0 ? p.damage : 0
    const knownMaxHp = p.maxHp > 0 && !p.maxHpEstimated ? p.maxHp : 0
    setSaveKillHp(damage > 0)
    setKillHpInput(String(knownMaxHp || damage || ''))
    setArmed('kill')
  }

  function toggleCondition(cond) {
    const has = p.conditions.some(c => c.name === cond)
    const next = has
      ? p.conditions.filter(c => c.name !== cond)
      : [...p.conditions, { name: cond, level: cond === 'Exhaustion' ? 1 : undefined }]
    onUpdate({ conditions: next })
  }

  // The level lives in the condition itself; a parallel `exhaustion` field was
  // written but never read (and never reset when the condition was removed).
  function setExhaustionLevel(level) {
    const next = p.conditions.map(c => c.name === 'Exhaustion' ? { ...c, level } : c)
    onUpdate({ conditions: next })
  }

  // Once the damage reaches max HP the monster is beaten on paper — the card
  // says so, the DM still decides with ☠. Only on the tablet: the TV must not
  // give it away before that decision.
  const monsterDown = !displayOnly && p.type === 'monster' && p.maxHp > 0 && (p.damage || 0) >= p.maxHp

  const cardClass = [
    'participant-card',
    p.type === 'player' ? 'card-player' : p.type === 'ally' ? 'card-ally' : 'card-monster',
    isActive && !p.dead ? 'card-active' : '',
    p.dying && !p.dead ? 'card-dying' : '',
    p.dead ? 'card-dead' : '',
    displayOnly ? 'card-display-only' : '',
  ].filter(Boolean).join(' ')

  // Colour ring on the miniature's base — monsters and allies both have minis.
  const ringColor = p.type !== 'player' ? getMonsterColor(p.color) : null
  const colorToken = ringColor && (
    <span
      className="monster-color-token"
      style={{
        backgroundColor: ringColor.hex,
        borderColor: ringColor.border,
      }}
      title={`Farbring: ${ringColor.label}`}
    />
  )
  const chipProps = {
    p, displayOnly, onUpdate,
    onConcClick: handleConcClick,
    onRemoveCondition: toggleCondition,
    onAddCondition: () => setShowConditions(true),
  }

  const duplicateButton = !displayOnly && onDuplicate && (
    <button
      className="btn btn-icon btn-ghost"
      onClick={onDuplicate}
      title="Duplizieren"
      aria-label={`${p.name} duplizieren`}
    ><Copy aria-hidden="true" /></button>
  )

  const editButton = (
    <button
      className="btn btn-icon btn-ghost"
      onClick={enterEdit}
      title="Bearbeiten"
      aria-label={`${p.name} bearbeiten`}
    ><Pencil aria-hidden="true" /></button>
  )

  return (
    <div className={cardClass}>
      {/* Initiative badge */}
      <div className="card-initiative">{p.initiative}</div>

      {editMode ? (
        <div className="card-body card-edit-body">
          <div className="card-edit-row">
            <input
              className="field card-edit-name"
              value={editName}
              onChange={e => setEditName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') confirmEdit(); if (e.key === 'Escape') setEditMode(false) }}
              placeholder="Name"
              autoFocus
            />
            <div className="card-edit-num-group">
              <span className="field-label">Init</span>
              <input
                type="number"
                inputMode="numeric"
                className="field card-edit-num"
                value={editInit}
                onChange={e => setEditInit(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') confirmEdit(); if (e.key === 'Escape') setEditMode(false) }}
                min="1" max="30"
              />
            </div>
            {p.type === 'monster' && (
              <div className="card-edit-num-group">
                <span className="field-label">Max HP</span>
                <input
                  type="number"
                  inputMode="numeric"
                  className="field card-edit-num"
                  value={editMaxHp}
                  onChange={e => setEditMaxHp(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') confirmEdit(); if (e.key === 'Escape') setEditMode(false) }}
                  min="1"
                />
              </div>
            )}
            {p.type === 'monster' && (
              <div className="card-edit-num-group">
                <span className="field-label">Schaden</span>
                <input
                  type="number"
                  inputMode="numeric"
                  className="field card-edit-num"
                  value={editDamage}
                  onChange={e => setEditDamage(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') confirmEdit(); if (e.key === 'Escape') setEditMode(false) }}
                  min="0"
                />
              </div>
            )}
          </div>
          {p.type !== 'player' && (
            <div className="card-edit-color-field">
              <span className="field-label">Farbring</span>
              <ColorPicker selectedColor={editColor} onChange={setEditColor} />
            </div>
          )}
          <div className="card-edit-actions">
            {onMove && (
              // Keyboard/touch alternative to dragging a card into place.
              <div className="card-move-group">
                <button
                  className="btn btn-icon"
                  onClick={() => onMove(-1)}
                  disabled={!canMoveUp}
                  title="Eine Position nach oben"
                  aria-label={`${p.name} eine Position nach oben`}
                ><ChevronUp aria-hidden="true" /></button>
                <button
                  className="btn btn-icon"
                  onClick={() => onMove(1)}
                  disabled={!canMoveDown}
                  title="Eine Position nach unten"
                  aria-label={`${p.name} eine Position nach unten`}
                ><ChevronDown aria-hidden="true" /></button>
              </div>
            )}
            <button className="btn btn-primary" onClick={confirmEdit}><Check aria-hidden="true" /> Speichern</button>
            <button className="btn btn-ghost" onClick={() => setEditMode(false)}>Abbrechen</button>
          </div>
        </div>
      ) : p.dead ? (
        /* ── GEFALLEN (Spieler / Verbündeter) ── */
        <div className="card-body">
          <div className="card-name-row">
            <span className="card-name">{p.name}</span>
            <span className="card-dead-label"><Skull aria-hidden="true" /> Gefallen</span>
            {!displayOnly && (
              <div className="card-actions">
                <button
                  className="btn revive-btn"
                  onClick={revive}
                  title="Wiederbeleben"
                  aria-label={`${p.name} wiederbeleben`}
                ><HeartPulse aria-hidden="true" /> Wiederbeleben</button>
                <RemoveButton name={p.name} armed={confirmRemove} onClick={requestRemove} long />
                {editButton}
              </div>
            )}
          </div>
        </div>
      ) : p.type === 'player' || p.type === 'ally' ? (
        /* ── PLAYER / ALLY LAYOUT ── */
        <div className="card-body">
          <div className="card-name-row">
            {colorToken}
            <span className="card-name">{p.name}</span>
            {!displayOnly && (
              <div className="card-actions">
                {editButton}
                {duplicateButton}
                {p.type === 'ally' && (
                  <>
                    <button
                      className="btn btn-icon btn-ghost"
                      onClick={defeatAlly}
                      title="Besiegt"
                      aria-label={`${p.name} als besiegt markieren`}
                    ><Skull aria-hidden="true" /></button>
                    <RemoveButton name={p.name} armed={confirmRemove} onClick={requestRemove} />
                  </>
                )}
              </div>
            )}
          </div>

          <ConditionChips {...chipProps}>
            {!displayOnly && !p.dying && (
              <button
                className="status-chip"
                onClick={startDeathSaves}
                title="Auf 0 HP / Todeswürfe setzen"
              >
                <Skull aria-hidden="true" />Todeswürfe
              </button>
            )}
          </ConditionChips>

          {p.dying && (
            <DeathSaves p={p} displayOnly={displayOnly} onToggle={toggleDeathSave} onStabilize={stabilize} />
          )}
        </div>
      ) : (
        /* ── MONSTER LAYOUT ── */
        <div className="card-body">
          <div className="card-name-row">
            {colorToken}
            <span className="card-name">{p.name}</span>
            <div className="monster-controls-row">
              <div className="damage-group">
                <span className="damage-label">Schaden</span>
                <span className="damage-value">{p.damage || 0}</span>
                {p.maxHp > 0 && <span className="damage-max">/ {p.maxHp}</span>}
              </div>
              {!displayOnly && (
                <>
                  <input
                    type="number"
                    inputMode="numeric"
                    className="field damage-input"
                    value={damageInput}
                    onChange={e => setDamageInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') applyDamage() }}
                    placeholder="Dmg"
                    min="1"
                  />
                  <button className="btn btn-icon dmg-btn" title="Schaden hinzufügen" onClick={() => applyDamage(1)} aria-label={`Schaden bei ${p.name} hinzufügen`}><Plus aria-hidden="true" /></button>
                  <button
                    className="btn btn-icon dmg-btn dmg-btn-minus"
                    onClick={() => applyDamage(-1)}
                    title="Schaden zurücknehmen / heilen"
                    aria-label={`Schaden bei ${p.name} zurücknehmen`}
                  ><Minus aria-hidden="true" /></button>
                  <button
                    className={`btn btn-icon${p.bloodied ? ' btn-danger' : ''}`}
                    onClick={() => onUpdate({ bloodied: !p.bloodied })}
                    title="Verwundet umschalten"
                    aria-label={`${p.name} verwundet`}
                    aria-pressed={!!p.bloodied}
                  ><Droplet aria-hidden="true" /></button>
                </>
              )}
            </div>
            {!displayOnly && (
              <div className="card-actions">
                {editButton}
                {duplicateButton}
                <button
                  className={`btn ${armed === 'kill' ? 'btn-danger' : monsterDown ? 'btn-icon btn-danger' : 'btn-icon btn-ghost'}`}
                  onClick={requestKill}
                  disabled={armed === 'kill' && saveKillHp && !validKillHp}
                  aria-expanded={armed === 'kill'}
                  aria-controls={armed === 'kill' ? killPromptId : undefined}
                  title={armed === 'kill' ? 'Nochmal tippen: besiegt' : 'Besiegt'}
                  aria-label={armed === 'kill' ? `${p.name} wirklich als besiegt markieren` : `${p.name} als besiegt markieren`}
                >{armed === 'kill' ? 'Besiegt?' : <Skull aria-hidden="true" />}</button>
                <RemoveButton name={p.name} armed={confirmRemove} onClick={requestRemove} />
              </div>
            )}
          </div>

          <ConditionChips {...chipProps}>
            {monsterDown && (
              <span className="monster-down-hint" title="Schaden erreicht die maximalen HP">
                Besiegt?
              </span>
            )}
          </ConditionChips>
          {!displayOnly && armed === 'kill' && (
            <div className="kill-hp-prompt" id={killPromptId}>
              <label className="kill-hp-choice">
                <input type="checkbox" checked={saveKillHp} onChange={e => setSaveKillHp(e.target.checked)} />
                HP für „{p.name}“ speichern?
              </label>
              {saveKillHp && (
                <label className="kill-hp-value" htmlFor={killHpId}>
                  Wie viele HP?
                  <input
                    id={killHpId}
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    className="field damage-input"
                    value={killHpInput}
                    onChange={e => setKillHpInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') requestKill() }}
                    aria-invalid={!validKillHp}
                  />
                </label>
              )}
              <button type="button" className="btn btn-ghost" onClick={() => setArmed(null)}>Abbrechen</button>
            </div>
          )}
        </div>
      )}

      {!displayOnly && showConditions && (
        <ConditionsMenu
          conditions={p.conditions || []}
          onToggle={toggleCondition}
          onSetExhaustionLevel={setExhaustionLevel}
          onClose={() => setShowConditions(false)}
        />
      )}

      {showConcModal && (
        <Modal
          onClose={closeConcModal}
          labelledBy={concTitleId}
          className="modal-box"
        >
            <div id={concTitleId} className="modal-title">Konzentration von {p.name}</div>
            <div className="modal-text">Schaden eingeben, um den DC zu berechnen</div>
            <div className="conc-modal-input-row">
              <input
                type="number"
                inputMode="numeric"
                className="field"
                value={concDmgInput}
                onChange={e => setConcDmgInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') computeConcDC() }}
                placeholder="Schaden"
                min="1"
                autoFocus
              />
              <button className="btn" onClick={computeConcDC}>DC berechnen</button>
            </div>
            <div className="modal-actions">
              <button className="btn btn-danger" onClick={loseConcentration}>Konzentration verloren</button>
              <button className="btn btn-ghost" onClick={closeConcModal}>Abbrechen</button>
            </div>
        </Modal>
      )}
    </div>
  )
}
