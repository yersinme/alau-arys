import { useEffect, useRef } from 'react'

const PALETTE = ['#ffcc4d', '#ff5e3a', '#ff2e88', '#a66bff', '#4dd2ff', '#7dff9b', '#ffffff', '#ffd9a0']

// Интерактивный салют: запускается автоматически, а по клику — в точку клика.
export default function Fireworks({ auto = true, density = 1 }) {
  const ref = useRef(null)
  const api = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2)
    const rockets = []
    const sparks = []
    let raf, timer, visible = true
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      w = r.width; h = r.height
      canvas.width = w * dpr; canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const rand = (a, b) => a + Math.random() * (b - a)

    const launch = (tx, ty) => {
      const x = tx ?? rand(w * 0.15, w * 0.85)
      const y = ty ?? rand(h * 0.12, h * 0.45)
      const sx = x + rand(-60, 60)
      rockets.push({ x: sx, y: h + 10, tx: x, ty: y, vx: (x - sx) / 60, vy: -(h + 10 - y) / 60, color: PALETTE[(Math.random() * PALETTE.length) | 0], life: 60 })
    }

    const explode = (x, y, color) => {
      const kind = Math.random()
      const n = kind < 0.25 ? 140 : 90
      const color2 = PALETTE[(Math.random() * PALETTE.length) | 0]
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n + rand(-0.05, 0.05)
        let sp = kind < 0.25 ? rand(1, 7) : rand(2.5, 5.5)
        if (kind > 0.75) sp = 4.6 + Math.sin(a * 5) * 1.2 // «цветок»
        sparks.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: rand(55, 95), max: 95,
          color: i % 3 === 0 ? color2 : color,
          glitter: Math.random() < 0.3,
          px: x, py: y,
        })
      }
    }

    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!visible) return
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = 'rgba(0,0,0,0.22)'
      ctx.fillRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]
        const px = r.x, py = r.y
        r.x += r.vx; r.y += r.vy; r.vy *= 0.985; r.life--
        ctx.strokeStyle = r.color
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(r.x, r.y); ctx.stroke()
        if (r.life <= 0 || r.y <= r.ty) { explode(r.x, r.y, r.color); rockets.splice(i, 1) }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.px = s.x; s.py = s.y
        s.vx *= 0.965; s.vy = s.vy * 0.965 + 0.055
        s.x += s.vx; s.y += s.vy; s.life--
        const alpha = Math.max(s.life / s.max, 0)
        if (s.glitter && Math.random() < 0.4) continue
        ctx.globalAlpha = alpha
        ctx.strokeStyle = s.color
        ctx.lineWidth = 1.8
        ctx.beginPath(); ctx.moveTo(s.px, s.py); ctx.lineTo(s.x, s.y); ctx.stroke()
        if (s.life <= 0) sparks.splice(i, 1)
      }
      ctx.globalAlpha = 1
    }
    tick()

    const schedule = () => {
      timer = setTimeout(() => {
        if (visible && document.visibilityState === 'visible') {
          launch()
          if (Math.random() < 0.35 * density) setTimeout(() => launch(), 250)
        }
        schedule()
      }, (reduced ? 3200 : rand(700, 1500)) / density)
    }
    if (auto) { setTimeout(() => { launch(); launch() }, 400); schedule() }

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(canvas)

    api.current = { launch }
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); ro.disconnect(); io.disconnect() }
  }, [auto, density])

  const onClick = (e) => {
    const r = ref.current.getBoundingClientRect()
    api.current?.launch(e.clientX - r.left, e.clientY - r.top)
  }

  return <canvas ref={ref} className="fw-canvas" onClick={onClick} aria-hidden="true" />
}
