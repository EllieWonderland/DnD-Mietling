import { useState, useRef, useEffect } from 'react'
import { createScenePlayback } from '../utils/scenePlayback.js'
import './AmbienceScene.css'

function makePoster(label) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
      <rect width="1600" height="900" fill="#101314" />
      <text x="800" y="470" text-anchor="middle" fill="#f3ead6" font-family="Instrument Sans, Arial, sans-serif" font-size="72" font-weight="600">${label}</text>
    </svg>
  `.trim()

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

// A new scene owns fresh status and callbacks, even after a previous failure.
export default function AmbienceScene({ scene, fit = 'contain' }) {
  if (!scene) return null
  return <Scene key={JSON.stringify([scene.key, scene.url])} scene={scene} fit={fit} />
}

function Scene({ scene, fit }) {
  const [videoStatus, setVideoStatus] = useState('loading')
  const videoRef = useRef(null)
  const playbackRef = useRef(null)

  useEffect(() => {
    const playback = createScenePlayback(videoRef.current, scene.url, setVideoStatus)
    playbackRef.current = playback
    return () => {
      playbackRef.current = null
      playback.dispose()
    }
  }, [scene.url])

  const poster = makePoster(scene.label)

  return (
    <div className="ambience-scene" role="dialog" aria-label={`Szene ${scene.label}`}>
      <div className="ambience-stage">
        <video
          ref={videoRef}
          className="ambience-video"
          style={{ objectFit: fit }}
          loop
          muted
          playsInline
          preload="auto"
          poster={poster}
        />

        {videoStatus !== 'ready' && (
          <div className="ambience-fallback">
            <div className="ambience-fallback-panel">
              <div role="status" aria-live="polite">
                <strong>{scene.label}</strong>
                <span>
                  {videoStatus === 'blocked'
                    ? 'Der Browser hat die automatische Wiedergabe blockiert.'
                    : videoStatus === 'error'
                      ? 'Video konnte nicht geladen oder abgespielt werden. Der statische Hintergrund bleibt sichtbar.'
                      : 'Video wird geladen.'}
                </span>
              </div>
              {(videoStatus === 'blocked' || videoStatus === 'error') && (
                <button className="btn btn-primary" type="button" onClick={() => playbackRef.current?.retry()}>
                  {videoStatus === 'blocked' ? 'Video starten' : 'Erneut laden'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
