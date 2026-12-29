import { useState } from 'react'
import { Square, Volume2 } from 'lucide-react'
import './Soundboard.css'
import { getEffectGroups, VIDEO_SCENES } from './soundboardData.jsx'
import MoodMixer from './MoodMixer.jsx'
import MusicLibrary from './MusicLibrary.jsx'

export default function Soundboard({
  playingMusicKey,
  volume,
  onVolumeChange,
  onPlayMusic,
  onPlayEffect,
  onOpenScene,
  onStopScene,
  activeSceneKey,
  activeSceneFit = 'contain',
  onToggleSceneFit,
  mood,
  onMoodChange,
  onSelectMusic,
  onStopMusic,
}) {
  // Accordion: only one category is open at a time (or none).
  const [openTab, setOpenTab] = useState(null) // 'music' | 'effects' | 'scenes' | null
  const toggle = tab => setOpenTab(t => (t === tab ? null : tab))

  const activeScene = activeSceneKey ? VIDEO_SCENES.find(s => s.key === activeSceneKey) : null

  return (
    <div className="soundboard">
      <h2 className="soundboard-header">Soundboard</h2>
      <div className="sb-volume">
        <Volume2 aria-hidden="true" />
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={volume}
          onChange={e => onVolumeChange(parseFloat(e.target.value))}
          aria-label="Lautstärke"
        />
      </div>

      <div className="sb-tabs" role="tablist">
        <button
          className={`btn${openTab === 'music' ? ' sb-tab-active' : ''}`}
          onClick={() => toggle('music')}
          aria-expanded={openTab === 'music'}
        >
          <span>Musik</span>
          {playingMusicKey && <span className="sb-live-dot" title="läuft" />}
        </button>
        <button
          className={`btn${openTab === 'effects' ? ' sb-tab-active' : ''}`}
          onClick={() => toggle('effects')}
          aria-expanded={openTab === 'effects'}
        >
          <span>Soundeffekte</span>
        </button>
        <button
          className={`btn${openTab === 'scenes' ? ' sb-tab-active' : ''}`}
          onClick={() => toggle('scenes')}
          aria-expanded={openTab === 'scenes'}
        >
          <span>Videoszenen</span>
          {activeScene && <span className="sb-live-dot" title="läuft" />}
        </button>
      </div>

      {openTab === 'music' && (
        <div className="sb-panel">
          {mood && onMoodChange && onSelectMusic && (
            <div className="sb-section">
              <div className="sb-section-label">Stimmung</div>
              <MoodMixer
                mood={mood}
                onMoodChange={onMoodChange}
                onCommit={onSelectMusic}
                onStop={onStopMusic}
                playingMusicKey={playingMusicKey}
              />
            </div>
          )}
          <div className="sb-section">
            <div className="sb-section-label">Bibliothek</div>
            <MusicLibrary playingMusicKey={playingMusicKey} onPlayMusic={onPlayMusic} />
          </div>
        </div>
      )}

      {openTab === 'effects' && (
        <div className="sb-panel">
          {getEffectGroups().map(group => (
            <div key={group.name} className="sb-section">
              <div className="sb-section-label">{group.name}</div>
              <div className="sb-grid">
                {group.tracks.map(track => (
                  <button
                    key={track.key}
                    className="sb-tile"
                    onClick={() => onPlayEffect(track)}
                    aria-label={track.label}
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

      {openTab === 'scenes' && (
        <div className="sb-panel">
          {activeScene && (
            <div className="sb-live-bar">
              <span className="sb-live-dot" />
              <span className="sb-live-text">{activeScene.label} läuft auf dem TV</span>
              {onToggleSceneFit && (
                <button
                  className="btn"
                  onClick={() => onToggleSceneFit(activeSceneKey)}
                  title={activeSceneFit === 'cover' ? 'Formatfüllend (Ränder ggf. beschnitten) — tippen für Anpassen' : 'Angepasst (ggf. schwarze Balken) — tippen für Formatfüllend'}
                  aria-label="Darstellung der Szene umschalten"
                >
                  {activeSceneFit === 'cover' ? 'Vollbild' : 'Anpassen'}
                </button>
              )}
              {onStopScene && (
                <button
                  className="btn btn-icon"
                  onClick={onStopScene}
                  title="Szene stoppen"
                  aria-label="Szene stoppen"
                >
                  <Square aria-hidden="true" />
                </button>
              )}
            </div>
          )}
          <div className="sb-grid">
            {VIDEO_SCENES.map(scene => (
              <button
                key={scene.key}
                className={`sb-tile${activeSceneKey === scene.key ? ' sb-playing' : ''}`}
                onClick={() => onOpenScene(scene)}
                aria-label={scene.label}
                title={scene.label}
              >
                <scene.Icon />
                <span className="sb-tile-label">{scene.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
