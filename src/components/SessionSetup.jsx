import { useState } from 'react'
import { Settings } from 'lucide-react'
import mietlingLogo from '../assets/images/mietling.webp'
import Soundboard from './Soundboard.jsx'
import SettingsDialog from './SettingsDialog.jsx'
import TvConnectPanel from './TvConnectPanel.jsx'
import './SessionSetup.css'

export default function SessionSetup({
  players,
  room,
  connectionStatus,
  connectionSince,
  onStart,
  onSavePlayers,
  playingMusicKey,
  volume,
  onVolumeChange,
  onPlayMusic,
  onPlayEffect,
  onOpenScene,
  onStopScene,
  activeSceneKey,
  activeSceneFit,
  onToggleSceneFit,
  mood,
  onMoodChange,
  onSelectMusic,
  onStopMusic,
}) {
  const [selected, setSelected] = useState(players.map(p => p.id))
  const [initiatives, setInitiatives] = useState({})
  const [showSettings, setShowSettings] = useState(false)

  function toggle(id) {
    setSelected(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function setInit(id, val) {
    setInitiatives(prev => ({ ...prev, [id]: val }))
  }

  function saveSettings(next) {
    // New members take part right away; removed ones must not stay selected.
    setSelected(prev => next
      .filter(p => prev.includes(p.id) || !players.some(old => old.id === p.id))
      .map(p => p.id))
    onSavePlayers(next)
    setShowSettings(false)
  }

  function canStart() {
    return selected.length > 0
  }

  return (
    <div className="setup-screen">
      <div className="setup-content">
        <header className="setup-header">
          <img src={mietlingLogo} alt="" className="setup-logo" />
          <div>
            <h1 className="setup-title">DnD Mietling</h1>
            <p className="setup-subtitle">Wähle die Teilnehmer für diese Session</p>
          </div>
        </header>

        <div className="setup-party">
          <div className="setup-list-head" aria-hidden="true">
            <span>Teilnehmer</span>
            <span>Initiative</span>
          </div>
          <div className="player-list">
            {players.map(p => (
              <div
                key={p.id}
                className={`player-row ${selected.includes(p.id) ? 'selected' : ''}`}
              >
                <label className="player-check-label">
                  <input
                    type="checkbox"
                    checked={selected.includes(p.id)}
                    onChange={() => toggle(p.id)}
                                    />
                  <span className="player-name">{p.name}</span>
                </label>
                {selected.includes(p.id) && (
                  <input
                    type="number"
                    inputMode="numeric"
                    className="field init-input"
                    value={initiatives[p.id] ?? ''}
                    onChange={e => setInit(p.id, e.target.value)}
                    placeholder="1"
                    min="1"
                    max="30"
                    aria-label={`Initiative von ${p.name}`}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="setup-actions">
            <button className="btn settings-open-btn" onClick={() => setShowSettings(true)}>
              <Settings aria-hidden="true" /> Einstellungen
            </button>
            <button
              className="btn btn-primary start-btn"
              disabled={!canStart()}
              onClick={() => onStart(selected, initiatives)}
            >
              Kampf beginnen
            </button>
          </div>
          {showSettings && (
            <SettingsDialog
              players={players}
              onSave={saveSettings}
              onClose={() => setShowSettings(false)}
            />
          )}

        </div>

        <div className="setup-media">
          <TvConnectPanel
            room={room}
            connectionStatus={connectionStatus}
            connectionSince={connectionSince}
          />

            <Soundboard
              playingMusicKey={playingMusicKey}
              volume={volume}
              onVolumeChange={onVolumeChange}
              onPlayMusic={onPlayMusic}
              onPlayEffect={onPlayEffect}
              onOpenScene={onOpenScene}
              onStopScene={onStopScene}
              activeSceneKey={activeSceneKey}
              activeSceneFit={activeSceneFit}
              onToggleSceneFit={onToggleSceneFit}
              mood={mood}
              onMoodChange={onMoodChange}
              onSelectMusic={onSelectMusic}
              onStopMusic={onStopMusic}
            />
        </div>
      </div>
    </div>
  )
}
