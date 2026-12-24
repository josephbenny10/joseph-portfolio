import { useEffect, useRef, useState } from 'react'

const TILE_WIDTH = 12
const TILE_HEIGHT = 7
const MAX_TILES = 7
const SPAWN_DISTANCE_PX = 12
const TILE_LIFETIME_MS = 350

/**
 * Minimal cinematic 12x7 (16:9) rectangular tile cursor trail for /portfolio-preview.
 * Uses a single HiDPI Canvas 2D surface + requestAnimationFrame with zero React
 * state updates during pointer movement, auto-disabled on touch/reduced-motion
 * and hidden during video playback.
 */
export default function CinematicCursorTrail({
  active = true,
  reducedMotion = false,
  primaryColor = '#F1E9DA',
  secondaryColor = '#AAA397',
}) {
  const canvasRef = useRef(null)
  const [isFineMouse, setIsFineMouse] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    setIsFineMouse(mq.matches)
    const onChange = (e) => setIsFineMouse(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const enabled = active && isFineMouse && !reducedMotion

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (!enabled) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      return
    }

    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let width = window.innerWidth
    let height = window.innerHeight

    const syncCanvasSize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    syncCanvasSize()
    window.addEventListener('resize', syncCanvasSize, { passive: true })

    const tiles = []
    let rafId = null
    let hasAnchor = false
    let anchorX = 0
    let anchorY = 0
    let smoothDx = 1
    let smoothDy = 0
    let spawnCount = 0

    const renderFrame = () => {
      const now = performance.now()
      ctx.clearRect(0, 0, width, height)

      // Prune expired tiles cleanly
      while (tiles.length > 0 && now - tiles[0].bornAt >= TILE_LIFETIME_MS) {
        tiles.shift()
      }

      const count = tiles.length
      for (let i = 0; i < count; i++) {
        const tile = tiles[i]
        const progress = Math.min(1, Math.max(0, (now - tile.bornAt) / TILE_LIFETIME_MS))
        const ease = 1 - Math.pow(progress, 1.55)
        // Gradual size & opacity taper from newest tile (count - 1) toward tail (0)
        const rankRatio = count > 1 ? i / (count - 1) : 1
        const tailFactor = 0.45 + 0.55 * rankRatio

        const scale = (0.35 + 0.65 * ease) * (0.65 + 0.35 * rankRatio)
        const alpha = 0.85 * ease * tailFactor
        if (alpha <= 0.005) continue

        const w = TILE_WIDTH * scale
        const h = TILE_HEIGHT * scale

        ctx.save()
        ctx.translate(tile.x, tile.y)
        ctx.rotate(tile.angle)
        ctx.globalAlpha = alpha
        ctx.fillStyle = tile.accent ? secondaryColor : primaryColor
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h)
        ctx.restore()
      }

      if (tiles.length > 0) {
        rafId = window.requestAnimationFrame(renderFrame)
      } else {
        rafId = null
      }
    }

    const startLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(renderFrame)
      }
    }

    const onPointerMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      const x = e.clientX
      const y = e.clientY

      if (!hasAnchor) {
        hasAnchor = true
        anchorX = x
        anchorY = y
        return
      }

      const dx = x - anchorX
      const dy = y - anchorY
      const dist = Math.hypot(dx, dy)
      if (dist < SPAWN_DISTANCE_PX) return

      const ux = dx / dist
      const uy = dy / dist

      // Smooth directional vector to prevent micro-jitter in tile rotation
      smoothDx = smoothDx * 0.55 + ux * 0.45
      smoothDy = smoothDy * 0.55 + uy * 0.45
      const angle = Math.atan2(smoothDy, smoothDx)

      // Cap steps per frame if cursor jumps rapidly across screen
      const steps = Math.min(3, Math.floor(dist / SPAWN_DISTANCE_PX))
      const now = performance.now()

      for (let s = 1; s <= steps; s++) {
        const px = anchorX + ux * (SPAWN_DISTANCE_PX * s)
        const py = anchorY + uy * (SPAWN_DISTANCE_PX * s)
        spawnCount += 1

        // Restrained alternating perpendicular stagger (+/- 1.2px)
        const stagger = (spawnCount % 2 === 0 ? 1 : -1) * 1.2
        const nx = -uy * stagger
        const ny = ux * stagger

        tiles.push({
          x: px + nx,
          y: py + ny,
          angle,
          bornAt: now - (steps - s) * 14,
          accent: spawnCount % 5 === 0,
        })

        if (tiles.length > MAX_TILES) {
          tiles.shift()
        }
      }

      anchorX = x
      anchorY = y
      startLoop()
    }

    const onPointerLeave = () => {
      hasAnchor = false
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('mouseleave', onPointerLeave, { passive: true })

    return () => {
      window.removeEventListener('resize', syncCanvasSize)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('mouseleave', onPointerLeave)
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [enabled, primaryColor, secondaryColor])

  if (!enabled) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[35]"
    />
  )
}
