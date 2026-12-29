import { useEffect, useRef } from 'react'
import useBackNavigation from '../hooks/useBackNavigation.js'
import defeatOutro from '../defeat_outro.mp3'
import mietlingLogo from '../assets/images/mietling.webp'
import './VictoryOverlay.css'

export default function DefeatOverlay({ onEnd, onContinue, muted = false, displayOnly = false }) {
  useBackNavigation(onContinue, !displayOnly)
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    let particles = Array.from({ length: 150 }, () => createParticle(canvas))
    let animId

    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      particles.forEach(p => {
        p.y += p.vy
        p.x += p.vx
        p.vy -= 0.04
        p.life -= p.decay
        p.size *= 0.998

        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.globalAlpha = Math.max(0, p.life)
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(0, 0, p.size, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      })
      particles = particles.filter(p => p.life > 0 && p.size >= 0.5)
      if (particles.length > 0) animId = requestAnimationFrame(animate)
    }

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) animate()

    let audio = null
    if (!muted) {
      audio = new Audio(defeatOutro)
      audio.play().catch(() => {})
    }

    return () => {
      cancelAnimationFrame(animId)
      if (audio) audio.pause()
    }
  }, [])

  // No backdrop handler — see VictoryOverlay: ending the combat drops the autosave.
  return (
    <div className="result-overlay result-defeat">
      <canvas ref={canvasRef} className="result-canvas" />
      <div className="stage result-content">
        <img src={mietlingLogo} alt="" className="stage-logo" />
        <div className="result-title">Niederlage</div>
        <div className="result-sub">Die Gruppe ist gefallen</div>
        {!displayOnly && (
          <div className="overlay-actions">
            <button className="btn btn-primary" onClick={onEnd}>Kampf beenden</button>
            <button className="btn" onClick={onContinue}>Doch weiterkämpfen</button>
          </div>
        )}
      </div>
    </div>
  )
}

function createParticle(canvas) {
  const colors = ['#a3342b', '#6e4526', '#47626d', '#f0857a']
  return {
    x: Math.random() * canvas.width,
    y: canvas.height + 10,
    vx: (Math.random() - 0.5) * 1.5,
    vy: -(Math.random() * 2.5 + 0.8),
    size: Math.random() * 6 + 2,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 1,
    decay: Math.random() * 0.005 + 0.002,
  }
}
