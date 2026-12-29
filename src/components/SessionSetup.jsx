import { useState } from 'react'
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
        <h1 className="setup-title">DnD Mietling</h1>
        <p className="setup-subtitle">Wähle die Teilnehmer für diese Session</p>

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
                  className="player-checkbox"
                />
                <span className="player-name">{p.name}</span>
              </label>
              <div className="player-row-right">
                {selected.includes(p.id) && (
                  <div className="init-input-wrap">
                    <span className="init-label">Initiative</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      className="init-input"
                      value={initiatives[p.id] ?? ''}
                      onChange={e => setInit(p.id, e.target.value)}
                      placeholder="1"
                      min="1"
                      max="30"
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <button className="settings-open-btn" onClick={() => setShowSettings(true)}>
          ⚙️ Einstellungen
        </button>
        {showSettings && (
          <SettingsDialog
            players={players}
            onSave={saveSettings}
            onClose={() => setShowSettings(false)}
          />
        )}

        <button
          className="start-btn"
          disabled={!canStart()}
          onClick={() => onStart(selected, initiatives)}
        >
          Kampf Beginnen
        </button>

        <TvConnectPanel
          room={room}
          connectionStatus={connectionStatus}
          connectionSince={connectionSince}
        />

        <div className="setup-soundboard">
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
