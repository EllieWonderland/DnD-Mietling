import { useState, useRef, useEffect, useLayoutEffect, useId } from 'react'
import {
  ArrowLeft, ChevronLeft, ChevronRight, Feather, Focus, HeartPulse, Music, Plus, RotateCcw, Skull, VenetianMask, Volume2,
} from 'lucide-react'
import ParticipantCard from './ParticipantCard.jsx'
import Modal from './Modal.jsx'
import ConnectionBadge from './ConnectionBadge.jsx'
import AddMonsterModal from './AddMonsterModal.jsx'
import DuplicateMonsterModal from './DuplicateMonsterModal.jsx'
import EndCombatDialog from './EndCombatDialog.jsx'
import VictoryOverlay from './VictoryOverlay.jsx'
import DefeatOverlay from './DefeatOverlay.jsx'
import { getEffectGroups } from './soundboardData.jsx'
import MoodMixer from './MoodMixer.jsx'
import MusicLibrary from './MusicLibrary.jsx'
import { getMonsterColor } from '../utils/monsterColors.js'
import { rememberDefeatedMonsters, findRememberedMonsterHp } from '../utils/monsterHpMemory.js'
import useBackNavigation from '../hooks/useBackNavigation.js'
import './Soundboard.css'
import './InitiativeTracker.css'

let monsterIdCounter = Date.now()

// ── Turn order ──────────────────────────────────────────────────────────────
// The order used to be nothing but the array position, so every sort by
// initiative (adding a monster, duplicating one, editing an initiative) wiped
// a manual tie resolution. It now lives in a persistent `order` field:
// initiative decides where a newcomer is placed, the DM owns everything after.

function renumber(rows) {
  return rows.map((p, i) => (p.order === i ? p : { ...p, order: i }))
}

// Brings a list into its stored order. Participants without `order` (a combat
// saved by an older version) keep their array position — sort is stable.
function orderedList(list) {
  return renumber([...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)))
}

// Swaps two places in the turn order. The initiative stays with the place, so
// the list remains sorted by initiative and a newcomer is placed against the
// swapped line-up, not behind the first one who happened to roll lower.
function swapPlaces(rows, a, b) {
  const next = [...rows]
  next[a] = { ...rows[b], initiative: rows[a].initiative }
  next[b] = { ...rows[a], initiative: rows[b].initiative }
  return next
}

// Places one participant according to initiative: in front of the first one
// that rolled lower, at the end if nobody did.
function insertByInitiative(list, entry) {
  const rows = orderedList(list)
  const at = rows.findIndex(p => p.initiative < entry.initiative)
  rows.splice(at === -1 ? rows.length : at, 0, entry)
  return renumber(rows)
}

// Who takes turns: everyone but the defeated monsters, which leave the list.
// `activeIndex` counts in this list.
function turnOrder(list) {
  return list.filter(p => !(p.type === 'monster' && p.dead))
}

// The next (dir 1) or previous (dir -1) place in the turn order. Fallen
// players and allies keep their card but are skipped. Passing the end of the
// list starts a new round (roundDelta). Returns null when there is nothing
// before the first turn of the combat. With nobody left standing it steps
// plainly, so the buttons still respond.
function stepTurn(order, from, dir, round) {
  const anyStanding = order.some(p => !p.dead)
  let idx = from
  let roundDelta = 0
  do {
    idx += dir
    if (idx >= order.length) {
      idx = 0
      roundDelta = 1
    } else if (idx < 0) {
      if (round <= 1) return null
      idx = order.length - 1
      roundDelta = -1
    }
  } while (anyStanding && order[idx].dead)
  return { idx, roundDelta }
}

// ── TV fit ──────────────────────────────────────────────────────────────────
// The TV has no input, so every row has to be on screen at all times — there
// is no scrolling and no separate turn-order strip. The list is split into as
// many columns as keep the rows largest and the rows are zoomed until they
// just fit. `zoom` rather than a transform, because it shrinks the
// layout itself — scrollHeight then tells whether it fits.
const TV_MAX_COLUMNS = 4
// With few participants the rows grow to fill the screen.
const TV_MAX_ZOOM = 2
// Rows this large are comfortable; no further column is opened for more.
const TV_COMFORT_ZOOM = 0.8
// A further column has to make the rows at least this much larger to be worth
// the narrower cards.
const TV_COLUMN_GAIN = 1.1
// Lower end of the search: a small row beats a row that is not there.
const TV_MIN_ZOOM = 0.15

function fitsIn(el) {
  return el.scrollHeight <= el.clientHeight + 1
}

function setRowZoom(el, zoom) {
  for (const row of el.children) row.style.zoom = zoom === 1 ? '' : String(zoom)
}

// Largest zoom at which the rows fit; left applied. Bisected, because chips
// wrap differently at every size and the height is not proportional to it.
function zoomToFit(el) {
  setRowZoom(el, TV_MAX_ZOOM)
  if (fitsIn(el)) return TV_MAX_ZOOM
  let low = TV_MIN_ZOOM
  let high = TV_MAX_ZOOM
  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2
    setRowZoom(el, mid)
    if (fitsIn(el)) low = mid
    else high = mid
  }
  setRowZoom(el, low)
  return low
}

function setColumns(el, cols) {
  if (cols > 1) {
    el.dataset.cols = String(cols)
    el.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`
    el.style.gridTemplateRows = `repeat(${Math.ceil(el.children.length / cols)}, auto)`
  } else {
    delete el.dataset.cols
    el.style.gridTemplateColumns = ''
    el.style.gridTemplateRows = ''
  }
}

function fitTvList(el) {
  if (!el) return
  const maxCols = Math.min(TV_MAX_COLUMNS, el.children.length)
  let best = { cols: 1, zoom: 0 }
  for (let cols = 1; cols <= maxCols; cols++) {
    setColumns(el, cols)
    const zoom = zoomToFit(el)
    if (cols === 1 || zoom > best.zoom * TV_COLUMN_GAIN) best = { cols, zoom }
    if (best.zoom >= TV_COMFORT_ZOOM) break
  }
  setColumns(el, best.cols)
  zoomToFit(el)
}

export default function InitiativeTracker({
  participants, setParticipants,
  round, activeIndex, setActiveIndex,
  onNextTurn, onPrevTurn, onEndCombat, victory, setVictory, defeat, setDefeat,
  onUpdateProfile,
  connectionStatus, connectionSince,
  displayOnly = false,
  playingMusicKey, volume, onVolumeChange, onPlayMusic, onPlayEffect,
  mood, onMoodChange, onSelectMusic, onStopMusic,
}) {
  const [showAddMonster, setShowAddMonster] = useState(false)
  const [showAddAlly, setShowAddAlly] = useState(false)
  const [duplicateTarget, setDuplicateTarget] = useState(null)
  const [confirmEnd, setConfirmEnd] = useState(false)
  useBackNavigation(() => setConfirmEnd(true), !displayOnly, 0)
  const [concentrationAlert, setConcentrationAlert] = useState(null)
  const [showSoundboard, setShowSoundboard] = useState(false)
  const [cTab, setCTab] = useState(null) // 'music' | 'effects' | 'scenes' | null
  // "Doch weiterkämpfen" must not re-announce the same result on the next
  // render. The lock lifts as soon as the board no longer meets the condition.
  const [dismissedResult, setDismissedResult] = useState(null) // 'victory' | 'defeat' | null
  const [reviveArmedId, setReviveArmedId] = useState(null)
  const reviveTimer = useRef(null)
  const concAlertTitleId = useId()
  // Swapping places is only allowed before the first action of a combat. A
  // combat resumed mid-fight is therefore already locked.
  const [canDrag, setCanDrag] = useState(!displayOnly && round === 1 && activeIndex === 0)
  const [dragOverIdx, setDragOverIdx] = useState(null)
  const [draggingIdx, setDraggingIdx] = useState(null)
  const dragItem = useRef(null)
  const longPressTimer = useRef(null)
  const preventTouchScroll = useRef(e => e.preventDefault()).current
  // Reordering the list for the swap preview makes React move the dragged DOM
  // node, which can drop its pointer capture. Window-level listeners guarantee
  // the drag always ends, capture or not.
  const endDragRef = useRef(null)
  const windowPointerUp = useRef(() => endDragRef.current?.(true)).current
  const windowPointerCancel = useRef(() => endDragRef.current?.(false)).current
  const cardRefs = useRef([])
  const listRef = useRef(null)
  const compactPanelRef = useRef(null)
  const compactRowRefs = useRef([])

  useEffect(() => {
    endDragRef.current = endDrag
  })

  // Drag cleanup on unmount (clear timer + scroll lock)
  useEffect(() => {
    return () => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current)
      if (reviveTimer.current) clearTimeout(reviveTimer.current)
      document.removeEventListener('touchmove', preventTouchScroll, { passive: false })
      window.removeEventListener('pointerup', windowPointerUp)
      window.removeEventListener('pointercancel', windowPointerCancel)
    }
  }, [preventTouchScroll, windowPointerUp, windowPointerCancel])

  const visible = turnOrder(participants)

  // Separate local memory; only explicitly approved HP are remembered.
  useEffect(() => {
    if (!displayOnly) rememberDefeatedMonsters(participants)
  }, [participants, displayOnly])

  // TV: refit after every render (a new participant or chip changes the
  // height) and whenever the screen size or the web font changes it. Runs
  // before paint, so the intermediate sizes are never visible.
  function fitTv() {
    fitTvList(listRef.current)
  }
  useLayoutEffect(() => {
    if (displayOnly) fitTv()
  })
  useEffect(() => {
    if (!displayOnly) return
    window.addEventListener('resize', fitTv)
    document.fonts?.ready.then(fitTv)
    return () => window.removeEventListener('resize', fitTv)
  }, [displayOnly])

  // Tablet: auto-scroll active card and sidebar into view at 2nd position.
  // The TV shows everything at once and never scrolls.
  useEffect(() => {
    if (displayOnly) return
    const timer = setTimeout(() => {
      // 1. Participant List: active element at 2nd position (previous element at top)
      if (listRef.current) {
        if (activeIndex <= 0) {
          listRef.current.scrollTo({ top: 0, behavior: 'smooth' })
        } else {
          const prevEl = cardRefs.current[activeIndex - 1]
          if (prevEl) {
            const top = prevEl.offsetTop - listRef.current.offsetTop
            listRef.current.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
          }
        }
      }

      // 2. Compact Order Panel: active element at 2nd position
      if (compactPanelRef.current) {
        // Mirrors the turn order of the main list so manual swaps land here too.
        const activeParticipant = visible[activeIndex]
        const compactActiveIdx = participants.findIndex(p => p.id === activeParticipant?.id)

        if (compactActiveIdx <= 0) {
          compactPanelRef.current.scrollTo({ top: 0, behavior: 'smooth' })
        } else {
          const prevRow = compactRowRefs.current[compactActiveIdx - 1]
          if (prevRow) {
            const top = prevRow.offsetTop - compactPanelRef.current.offsetTop
            compactPanelRef.current.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
          }
        }
      }
    }, 40)

    return () => clearTimeout(timer)
  }, [activeIndex, round, displayOnly])

  // Victory/Defeat: react to any participant change. The first result
  // is locked (guard) so both overlays/sounds don't play.
  useEffect(() => {
    if (victory || defeat) return
    const monsters = participants.filter(p => p.type === 'monster')
    const players = participants.filter(p => p.type === 'player')
    const allMonstersDead = monsters.length > 0 && monsters.every(m => m.dead)
    // Players have no HP: they are down while making death saves or once dead.
    const allPlayersDown = players.length > 0 && players.every(p => p.dying || p.dead)
    if (allMonstersDead) {
      if (dismissedResult !== 'victory') setVictory(true)
    } else if (allPlayersDown && monsters.some(m => !m.dead)) {
      if (dismissedResult !== 'defeat') setDefeat(true)
    } else if (dismissedResult) {
      // The situation changed — a later victory may be announced again.
      setDismissedResult(null)
    }
  }, [participants, victory, defeat, dismissedResult, setVictory, setDefeat])

  function addMonster(name, initiative, hp, color = null) {
    const id = `monster-${monsterIdCounter++}`
    const newMonster = {
      id, name, type: 'monster',
      initiative: Math.max(1, parseInt(initiative) || 1),
      hp: parseInt(hp) || 0,
      maxHp: parseInt(hp) || 0,
      damage: 0,
      bloodied: false, dead: false,
      conditions: [],
      color: color || null,
    }
    setParticipantsKeepingTurn(insertByInitiative(participants, newMonster))
  }

  // Allies count their own HP, like the players.
  function addAlly(name, initiative, color = null) {
    const id = `ally-${monsterIdCounter++}`
    const newAlly = {
      id, name, type: 'ally',
      initiative: Math.max(1, parseInt(initiative) || 1),
      conditions: [],
      deathSaves: { successes: 0, failures: 0 },
      color: color || null,
    }
    setParticipantsKeepingTurn(insertByInitiative(participants, newAlly))
  }

  // A newcomer or a changed initiative shifts the places, but whoever is on
  // turn stays on turn. Before the first turn the top of the list starts,
  // whoever that is now.
  function setParticipantsKeepingTurn(next) {
    setParticipants(next)
    if (canDrag) return
    const activeId = visible[activeIndex]?.id
    const newIdx = turnOrder(next).findIndex(p => p.id === activeId)
    if (newIdx >= 0 && newIdx !== activeIndex) setActiveIndex(newIdx)
  }

  // Someone leaves the turn order (removed, or a monster defeated). Everyone
  // behind them moves up a place; if it was their turn, the next one still
  // standing in this round takes over.
  function setParticipantsLeaving(id, next) {
    const leftIdx = visible.findIndex(p => p.id === id)
    setParticipants(next)
    if (leftIdx >= 0 && leftIdx < activeIndex) {
      setActiveIndex(activeIndex - 1)
    } else if (leftIdx === activeIndex) {
      const order = turnOrder(next)
      const idx = Math.min(activeIndex, Math.max(0, order.length - 1))
      const standing = order.findIndex((p, i) => i >= idx && !p.dead)
      setActiveIndex(standing >= 0 ? standing : idx)
    }
  }

  function removeAlly(id) {
    setParticipantsLeaving(id, participants.filter(p => p.id !== id))
  }

  // Copies a monster or an ally fresh: full health, no conditions. An empty
  // initiative keeps the original's.
  function duplicateParticipant(original, color, initiative) {
    const copy = {
      ...original,
      id: `${original.type}-${monsterIdCounter++}`,
      initiative: parseInt(initiative) > 0 ? parseInt(initiative) : original.initiative,
      color: color ?? null,
      bloodied: false,
      dead: false,
      conditions: [],
    }
    if (original.type === 'ally') {
      copy.dying = false
      copy.deathSaves = { successes: 0, failures: 0 }
    } else {
      copy.damage = 0
      copy.rememberedHp = null
      if (!(copy.maxHp > 0)) {
        const remembered = findRememberedMonsterHp(original.name)
        if (remembered) {
          copy.hp = remembered.hp
          copy.maxHp = remembered.hp
          copy.maxHpEstimated = false
        }
      }
    }
    setParticipantsKeepingTurn(insertByInitiative(participants, copy))
  }

  function updateParticipant(id, changes, alertData) {
    let next = participants.map(p => p.id === id ? { ...p, ...changes } : p)
    if ('initiative' in changes) {
      // Only the edited participant moves; everyone else keeps their place.
      const moved = next.find(p => p.id === id)
      next = insertByInitiative(next.filter(p => p.id !== id), moved)
    }
    setParticipantsKeepingTurn(next)
    // The card edit is the second way to rename a player. Without this it
    // would only live in the combat state while the setup screen wrote the
    // profile — two paths, two results.
    const edited = participants.find(p => p.id === id)
    if (edited?.type === 'player' && 'name' in changes) {
      onUpdateProfile?.(id, changes.name)
    }
    if (!displayOnly && alertData) setConcentrationAlert(alertData)
  }

  // Keyboard/touch alternative to the drag gesture (todo.md, Punkt 24). Moves
  // within the visible list so a hidden dead monster cannot swallow a step.
  function moveParticipant(id, delta) {
    const idx = visible.findIndex(p => p.id === id)
    const target = idx + delta
    if (idx < 0 || target < 0 || target >= visible.length) return
    const rows = orderedList(participants)
    const a = rows.findIndex(p => p.id === visible[idx].id)
    const b = rows.findIndex(p => p.id === visible[target].id)
    if (a < 0 || b < 0) return
    setParticipants(renumber(swapPlaces(rows, a, b)))
  }

  function killMonster(id, rememberedHp = null) {
    setParticipantsLeaving(id, participants.map(p => p.id === id ? { ...p, dead: true, rememberedHp } : p))
  }

  // The way back from ☠, from the right-hand strip: the monster returns to its
  // old place with its damage, as if the tap had never happened.
  function reviveMonster(id) {
    setParticipantsKeepingTurn(participants.map(p => p.id === id ? { ...p, dead: false } : p))
  }

  // Two taps like ✕ on a card: the first one shows "Wiederbeleben?", the second
  // one revives. Disarms itself after a few seconds.
  function requestRevive(id) {
    if (reviveTimer.current) clearTimeout(reviveTimer.current)
    if (reviveArmedId === id) {
      setReviveArmedId(null)
      reviveMonster(id)
      return
    }
    setReviveArmedId(id)
    reviveTimer.current = setTimeout(() => setReviveArmedId(null), 4000)
  }

  function removeMonster(id) {
    setParticipantsLeaving(id, participants.filter(p => p.id !== id))
    // Deliberately no victory check here: a monster that is taken off the list
    // was never defeated. Only ☠ (killMonster) can win the fight.
  }

  function handleNextTurn() {
    // First turn taken -> the order is fixed for the rest of the combat.
    setCanDrag(false)
    const step = stepTurn(visible, activeIndex, 1, round)
    setActiveIndex(step.idx)
    if (step.roundDelta > 0) onNextTurn()
  }

  const prevStep = stepTurn(visible, activeIndex, -1, round)

  function handlePrevTurn() {
    if (!prevStep) return
    setActiveIndex(prevStep.idx)
    if (prevStep.roundDelta < 0) onPrevTurn()
  }

  // ── Pointer-based Drag&Drop (Mouse + Touch) ──
  // Long-press threshold to prevent accidental dragging while scrolling on tablets.
  const LONG_PRESS_MS = 450
  const MOVE_CANCEL_PX = 12
  const MOUSE_START_PX = 6

  function clearLongPress() {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  // Prevent native scrolling during active drag (non-passive -> preventDefault works).
  function activateDrag() {
    const st = dragItem.current
    if (!st || st.active) return
    st.active = true
    setDraggingIdx(st.fromIdx)
    try { st.el.setPointerCapture(st.pointerId) } catch { /* ignore */ }
    if (navigator.vibrate) navigator.vibrate(15)
    document.addEventListener('touchmove', preventTouchScroll, { passive: false })
    window.addEventListener('pointerup', windowPointerUp)
    window.addEventListener('pointercancel', windowPointerCancel)
  }

  function endDrag(doSwap) {
    clearLongPress()
    const st = dragItem.current
    if (st && st.active) {
      try { st.el.releasePointerCapture(st.pointerId) } catch { /* ignore */ }
      document.removeEventListener('touchmove', preventTouchScroll, { passive: false })
      window.removeEventListener('pointerup', windowPointerUp)
      window.removeEventListener('pointercancel', windowPointerCancel)
      if (doSwap) {
        const from = st.fromIdx
        const to = dragOverIdx
        if (to !== null && from !== to) {
          // Swap places: dragged character and target character swap positions
          const fromP = visible[from]
          const toP = visible[to]
          if (fromP && toP) {
            const rows = orderedList(participants)
            const fromGlobal = rows.findIndex(p => p.id === fromP.id)
            const toGlobal = rows.findIndex(p => p.id === toP.id)
            // Renumbering writes the swap into `order`, so the next monster
            // that joins cannot undo it.
            setParticipants(renumber(swapPlaces(rows, fromGlobal, toGlobal)))
          }
        }
      }
    }
    dragItem.current = null
    setDraggingIdx(null)
    setDragOverIdx(null)
  }

  function onPointerDown(e, idx) {
    if (!canDrag) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    // Do not drag if an interactive element on the card is tapped
    if (e.target.closest('button, input, select, textarea, label, a, [role="button"]')) return
    dragItem.current = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      fromIdx: idx,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      el: e.currentTarget,
    }
    if (e.pointerType !== 'mouse') {
      // Touch/Pen: wait for long-press so swiping still scrolls
      longPressTimer.current = setTimeout(activateDrag, LONG_PRESS_MS)
    }
    // Mouse drags start in onPointerMove after a few pixels, so a plain click
    // on a card can never turn into a swap.
  }

  function onPointerMove(e) {
    const st = dragItem.current
    if (!st) return
    if (!st.active) {
      const dx = Math.abs(e.clientX - st.startX)
      const dy = Math.abs(e.clientY - st.startY)
      if (st.pointerType === 'mouse') {
        if (dx > MOUSE_START_PX || dy > MOUSE_START_PX) activateDrag()
        return
      }
      // Touch/Pen before activation: too much movement = scroll gesture -> cancel
      if (dx > MOVE_CANCEL_PX || dy > MOVE_CANCEL_PX) {
        clearLongPress()
        dragItem.current = null
      }
      return
    }
    // Active drag: determine target row under pointer. Leaving the list clears
    // the target again, so releasing outside cancels instead of swapping with
    // whatever happened to be hovered last.
    const target = document.elementFromPoint(e.clientX, e.clientY)
    const rowEl = target && target.closest('[data-row-idx]')
    const overIdx = rowEl ? Number(rowEl.dataset.rowIdx) : null
    if (overIdx !== dragOverIdx) setDragOverIdx(overIdx)
  }

  function onPointerUp() {
    endDrag(true)
  }

  function onPointerCancel() {
    endDrag(false)
  }

  // While a swap is being aimed, render the list exactly as it will look once
  // released, and keep both partners clearly marked. Indices stay tied to
  // positions (not to cards), so hovering does not oscillate.
  const swapActive =
    draggingIdx !== null && dragOverIdx !== null && dragOverIdx !== draggingIdx
  const swapSourceId = draggingIdx !== null ? visible[draggingIdx]?.id ?? null : null
  const swapTargetId = swapActive ? visible[dragOverIdx]?.id ?? null : null

  const previewRows = swapActive
    ? swapPlaces(visible, draggingIdx, dragOverIdx)
    : visible

  // Whoever ends up acting at the active position - during a preview that is
  // already the swap partner, so both columns agree.
  const activeRowId = previewRows[activeIndex]?.id ?? null

  // Right-hand strip shows the same turn order, dead monsters included.
  const compactRows = (() => {
    const rows = [...participants]
    if (swapActive && swapSourceId && swapTargetId) {
      const a = rows.findIndex(p => p.id === swapSourceId)
      const b = rows.findIndex(p => p.id === swapTargetId)
      if (a >= 0 && b >= 0) [rows[a], rows[b]] = [rows[b], rows[a]]
    }
    return rows
  })()

  return (
    <div className={`tracker-layout ${displayOnly ? 'tracker-display-mode' : ''}`}>
      <header className="tracker-header">
        {displayOnly
          ? <div />
          : (
            <div className="tracker-header-left">
              <button className="btn btn-ghost" onClick={() => setConfirmEnd(true)}><ArrowLeft aria-hidden="true" /> Beenden</button>
              {connectionStatus && (
                <ConnectionBadge status={connectionStatus} since={connectionSince} />
              )}
              {onPlayMusic && (
                <button
                  className={`btn btn-icon${showSoundboard ? ' sb-tab-active' : ''}`}
                  onClick={() => setShowSoundboard(s => !s)}
                  title="Soundboard"
                  aria-label="Soundboard"
                  aria-expanded={showSoundboard}
                ><Music aria-hidden="true" /></button>
              )}
            </div>
          )
        }
        <div className="round-display">
          <span className="round-label">Runde</span>
          <span className="round-number">{round}</span>
        </div>
        {displayOnly
          ? <div />
          : (
            <div className="tracker-header-actions">
              <button className="btn add-ally-btn" onClick={() => setShowAddAlly(true)}><Plus aria-hidden="true" /> Verbündeter</button>
              <button className="btn add-monster-btn" onClick={() => setShowAddMonster(true)}><Plus aria-hidden="true" /> Monster</button>
            </div>
          )
        }
      </header>

      {!displayOnly && showSoundboard && onPlayMusic && (() => {
        const toggleTab = tab => setCTab(t => (t === tab ? null : tab))
        return (
        <div className="combat-sb-panel">
          <div className="sb-volume">
            <Volume2 aria-hidden="true" />
            <input
              type="range" min="0" max="1" step="0.01"
              value={volume ?? 0.72}
              onChange={e => onVolumeChange(parseFloat(e.target.value))}
              aria-label="Lautstärke"
            />
          </div>

          <div className="sb-tabs">
            <button
              className={`btn${cTab === 'music' ? ' sb-tab-active' : ''}`}
              onClick={() => toggleTab('music')}
            >
              Musik{playingMusicKey && <span className="sb-live-dot" title="läuft" />}
            </button>
            <button
              className={`btn${cTab === 'effects' ? ' sb-tab-active' : ''}`}
              onClick={() => toggleTab('effects')}
            >
              Soundeffekte
            </button>
          </div>

          {cTab === 'music' && (
            <div className="combat-sb-tabpanel">
              {mood && onMoodChange && onSelectMusic && (
                <MoodMixer
                  mood={mood}
                  onMoodChange={onMoodChange}
                  onCommit={onSelectMusic}
                  onStop={onStopMusic}
                  playingMusicKey={playingMusicKey}
                />
              )}
              <MusicLibrary playingMusicKey={playingMusicKey} onPlayMusic={onPlayMusic} variant="compact" />
            </div>
          )}

          {cTab === 'effects' && (
            <div className="combat-sb-tabpanel">
              {getEffectGroups().map(group => (
                <div key={group.name} className="sb-section">
                  <span className="sb-section-label">{group.name}</span>
                  <div className="sb-grid">
                    {group.tracks.map(track => (
                      <button
                        key={track.key}
                        className="sb-tile"
                        onClick={() => onPlayEffect(track)}
                        title={track.label}
                      >
                        <track.Icon />
                        <span className="sb-tile-label">{track.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>
        )
      })()}

      <div className="tracker-body">
        <div className="participant-list" ref={listRef}>
          {previewRows.map((p, idx) => (
            <div
              key={p.id}
              ref={el => { cardRefs.current[idx] = el }}
              data-row-idx={idx}
              onPointerDown={e => onPointerDown(e, idx)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              className={[
                canDrag ? 'draggable-row' : '',
                p.id === swapSourceId ? 'swap-source' : '',
                p.id === swapTargetId ? 'swap-target' : '',
              ].filter(Boolean).join(' ')}
            >
              <ParticipantCard
                participant={p}
                isActive={idx === activeIndex}
                onUpdate={(changes, alertData) => updateParticipant(p.id, changes, alertData)}
                onKill={p.type === 'monster' ? hp => killMonster(p.id, hp) : undefined}
                onRemove={p.type === 'monster' ? () => removeMonster(p.id) : () => removeAlly(p.id)}
                onDuplicate={p.type !== 'player' ? () => setDuplicateTarget(p) : undefined}
                onMove={canDrag ? delta => moveParticipant(p.id, delta) : undefined}
                canMoveUp={canDrag && idx > 0}
                canMoveDown={canDrag && idx < previewRows.length - 1}
                displayOnly={displayOnly}
              />
            </div>
          ))}
        </div>

        {/* Tablet only: the TV shows the whole list and needs no overview. */}
        {!displayOnly && (
        <div className="compact-order-panel" ref={compactPanelRef}>
          {compactRows.map((p, cIdx) => {
              // Fallen players/allies stay in the strip, just as dead monsters do.
              const isDead = !!p.dead
              const isActive = !isDead && p.id === activeRowId
              const monsterCol = p.color ? getMonsterColor(p.color) : null
              // A defeated monster has no card left — its row is the way back.
              const revivable = isDead && p.type === 'monster'
              const reviveArmed = revivable && reviveArmedId === p.id
              const Row = revivable ? 'button' : 'div'
              return (
                <Row
                  key={p.id}
                  ref={el => { compactRowRefs.current[cIdx] = el }}
                  className={[
                    'compact-row',
                    p.type === 'player' ? 'compact-player' : p.type === 'ally' ? 'compact-ally' : 'compact-monster',
                    isActive ? 'compact-active' : '',
                    isDead ? 'compact-dead' : '',
                    revivable ? 'compact-revivable' : '',
                    reviveArmed ? 'compact-revive-armed' : '',
                    p.id === swapSourceId ? 'compact-swap-source' : '',
                    p.id === swapTargetId ? 'compact-swap-target' : '',
                  ].filter(Boolean).join(' ')}
                  {...(revivable && {
                    type: 'button',
                    onClick: () => requestRevive(p.id),
                    title: reviveArmed ? 'Nochmal tippen zum Wiederbeleben' : 'Besiegt, antippen zum Wiederbeleben',
                    'aria-label': reviveArmed ? `${p.name} wirklich wiederbeleben` : `${p.name} wiederbeleben`,
                  })}
                >
                  {monsterCol && (
                    <span
                      className="compact-color-dot"
                      style={{
                        backgroundColor: monsterCol.hex,
                        borderColor: monsterCol.border,
                      }}
                      title={`Farbring: ${monsterCol.label}`}
                    />
                  )}
                  <span className="compact-name">{p.name}</span>
                  {!isDead && p.concentration && <Focus role="img" aria-label="Konzentration" />}
                  {!isDead && p.hidden && <VenetianMask role="img" aria-label="Versteckt" />}
                  {!isDead && p.flying && <Feather role="img" aria-label="Fliegend" />}
                  {p.dying && <HeartPulse className="compact-dying" role="img" aria-label="Todeswürfe" />}
                  {reviveArmed
                    ? <span className="compact-revive"><RotateCcw aria-hidden="true" /> Wiederbeleben?</span>
                    : isDead && <Skull role="img" aria-label="Besiegt" />}
                </Row>
              )
            })}
        </div>
        )}
      </div>

      {!displayOnly && (
        <footer className="tracker-footer">
          <button
            className="btn"
            onClick={handlePrevTurn}
            disabled={!prevStep}
          >
            <ChevronLeft aria-hidden="true" /> Zurück
          </button>
          <button className="btn btn-primary next-turn-btn" onClick={handleNextTurn}>
            Nächster Zug <ChevronRight aria-hidden="true" />
          </button>
        </footer>
      )}

      {!displayOnly && showAddMonster && (
        <AddMonsterModal
          onAdd={(name, initiative, hp, color) => { addMonster(name, initiative, hp, color); setShowAddMonster(false) }}
          onClose={() => setShowAddMonster(false)}
        />
      )}

      {!displayOnly && showAddAlly && (
        <AddMonsterModal
          title="Verbündeten hinzufügen"
          isAlly
          onAdd={(name, initiative, _hp, color) => { addAlly(name, initiative, color); setShowAddAlly(false) }}
          onClose={() => setShowAddAlly(false)}
        />
      )}

      {!displayOnly && duplicateTarget && (
        <DuplicateMonsterModal
          monster={duplicateTarget}
          onSelectColor={(newColor, initiative) => {
            duplicateParticipant(duplicateTarget, newColor, initiative)
            setDuplicateTarget(null)
          }}
          onClose={() => setDuplicateTarget(null)}
        />
      )}

      {!displayOnly && confirmEnd && (
        <EndCombatDialog
          round={round}
          onConfirm={() => { setConfirmEnd(false); onEndCombat() }}
          onCancel={() => setConfirmEnd(false)}
        />
      )}

      {!displayOnly && concentrationAlert && (
        <Modal
          onClose={() => setConcentrationAlert(null)}
          labelledBy={concAlertTitleId}
          className="modal-box"
        >
            <div id={concAlertTitleId} className="modal-title">Konzentrationswurf</div>
            <div className="concentration-dc">DC {concentrationAlert.dc}</div>
            <div className="modal-text">
              {concentrationAlert.name} hat {concentrationAlert.damage} Schaden erhalten
            </div>
            <button className="btn btn-primary" onClick={() => setConcentrationAlert(null)}>OK</button>
        </Modal>
      )}

      {victory && !defeat && (
        <VictoryOverlay
          onEnd={() => { setVictory(false); onEndCombat() }}
          onContinue={() => { setDismissedResult('victory'); setVictory(false) }}
          muted={!displayOnly}
          displayOnly={displayOnly}
        />
      )}

      {defeat && (
        <DefeatOverlay
          onEnd={() => { setDefeat(false); onEndCombat() }}
          onContinue={() => { setDismissedResult('defeat'); setDefeat(false) }}
          muted={!displayOnly}
          displayOnly={displayOnly}
        />
      )}
    </div>
  )
}
