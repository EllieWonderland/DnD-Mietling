import { useEffect, useRef } from 'react'
import useBackNavigation from '../hooks/useBackNavigation.js'
import orchestralWin from '../orchestral_win.mp3'
import mietlingLogo from '../assets/images/mietling.webp'
import './VictoryOverlay.css'

export default function VictoryOverlay({ onEnd, onContinue, muted = false, displayOnly = false }) {
  useBackNavigation(onContinue, !displayOnly)
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    // One burst, then calm: a particle that burnt out is not replaced.
    let particles = Array.from({ length: 180 }, () => createParticle(canvas))
    let animId

    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      particles.forEach(p => {
        p.y += p.vy
        p.x += p.vx
        p.vy += 0.12
        p.life -= p.decay
        p.rotation += p.rotSpeed

        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rotation)
        ctx.globalAlpha = Math.max(0, p.life)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.5)
        ctx.restore()
      })
      particles = particles.filter(p => p.life > 0)
      if (particles.length > 0) animId = requestAnimationFrame(animate)
    }

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) animate()

    let audio = null
    if (!muted) {
      audio = new Audio(orchestralWin)
      audio.play().catch(() => {})
    }

    return () => {
      cancelAnimationFrame(animId)
      if (audio) audio.pause()
    }
  }, [])

  // No backdrop handler: ending a combat wipes the autosave, so it must take a
  // deliberate press on the button — not a stray tap next to it.
  return (
    <div className="result-overlay result-victory">
      <canvas ref={canvasRef} className="result-canvas" />
      <div className="stage result-content">
        <img src={mietlingLogo} alt="" className="stage-logo" />
        <div className="result-title">Sieg</div>
        <div className="result-sub">Der Kampf ist gewonnen</div>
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
  const colors = ['#edcf99', '#f3ead6', '#e0a878', '#8fbcd4', '#72855a']
  return {
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height * 0.5 - 50,
    vx: (Math.random() - 0.5) * 4,
    vy: Math.random() * -6 - 2,
    size: Math.random() * 10 + 4,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 1,
    decay: Math.random() * 0.008 + 0.004,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.15,
  }
}

