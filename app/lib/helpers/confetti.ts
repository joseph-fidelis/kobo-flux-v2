/**
 * Dependency-free confetti: two cannons fire from the bottom corners on a
 * full-screen canvas, which removes itself when the last piece falls away.
 * Skipped entirely for users who prefer reduced motion.
 */

const COLORS = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#a855f7', '#ec4899', '#facc15']
const PIECES_PER_CANNON = 90
const GRAVITY = 0.32
const DRAG = 0.985
const MAX_DURATION_MS = 4500

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  rotation: number
  spin: number
  wobble: number
  wobbleSpeed: number
  width: number
  height: number
  color: string
  round: boolean
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function cannon(originX: number, originY: number, angleDeg: number): Piece[] {
  return Array.from({ length: PIECES_PER_CANNON }, () => {
    const angle = ((angleDeg + randomBetween(-18, 18)) * Math.PI) / 180
    const speed = randomBetween(14, 26)
    return {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: -Math.sin(angle) * speed,
      rotation: randomBetween(0, Math.PI * 2),
      spin: randomBetween(-0.25, 0.25),
      wobble: randomBetween(0, Math.PI * 2),
      wobbleSpeed: randomBetween(0.05, 0.12),
      width: randomBetween(6, 11),
      height: randomBetween(8, 16),
      color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
      round: Math.random() < 0.25,
    }
  })
}

export function launchConfetti() {
  if (!import.meta.client) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '60', // above the dialog overlay (z-50) so it rains over the modal
  })
  document.body.appendChild(canvas)

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    canvas.remove()
    return
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = window.innerWidth
  const height = window.innerHeight
  canvas.width = width * dpr
  canvas.height = height * dpr
  ctx.scale(dpr, dpr)

  const pieces = [
    ...cannon(0, height, 62), // bottom-left, aimed up and right
    ...cannon(width, height, 118), // bottom-right, aimed up and left
  ]

  const startedAt = performance.now()

  function frame(now: number) {
    ctx!.clearRect(0, 0, width, height)
    const elapsed = now - startedAt
    // Fade everything out over the last second.
    const fade = Math.min(1, Math.max(0, (MAX_DURATION_MS - elapsed) / 1000))
    let alive = 0

    for (const p of pieces) {
      p.vx *= DRAG
      p.vy = p.vy * DRAG + GRAVITY
      p.wobble += p.wobbleSpeed
      p.x += p.vx + Math.sin(p.wobble) * 0.8
      p.y += p.vy
      p.rotation += p.spin

      if (p.y > height + 40) continue
      alive += 1

      ctx!.save()
      ctx!.globalAlpha = fade
      ctx!.translate(p.x, p.y)
      ctx!.rotate(p.rotation)
      // Squash horizontally with the wobble so pieces look like they're tumbling.
      ctx!.scale(Math.cos(p.wobble), 1)
      ctx!.fillStyle = p.color
      if (p.round) {
        ctx!.beginPath()
        ctx!.arc(0, 0, p.width / 2, 0, Math.PI * 2)
        ctx!.fill()
      }
      else {
        ctx!.fillRect(-p.width / 2, -p.height / 2, p.width, p.height)
      }
      ctx!.restore()
    }

    if (alive > 0 && elapsed < MAX_DURATION_MS) {
      requestAnimationFrame(frame)
    }
    else {
      canvas.remove()
    }
  }

  requestAnimationFrame(frame)
}
