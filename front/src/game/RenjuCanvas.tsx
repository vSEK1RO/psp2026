import { useEffect, useRef, type MouseEvent } from 'react'
import type { GameSnapshot } from './protocol'

const SIZE = 15
const CANVAS_SIZE = 600
const MARGIN = 32
const CELL = (CANVAS_SIZE - MARGIN * 2) / (SIZE - 1)
const STARS: [number, number][] = [[3, 3], [11, 3], [3, 11], [11, 11], [7, 7]]

export default function RenjuCanvas({
  snapshot,
  onBuild,
}: {
  snapshot: GameSnapshot
  onBuild: (row: number, col: number) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#d9b06c'
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)

    ctx.strokeStyle = '#49321a'
    ctx.lineWidth = 1.2
    for (let i = 0; i < SIZE; i++) {
      const pos = MARGIN + i * CELL
      ctx.beginPath()
      ctx.moveTo(MARGIN, pos)
      ctx.lineTo(CANVAS_SIZE - MARGIN, pos)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(pos, MARGIN)
      ctx.lineTo(pos, CANVAS_SIZE - MARGIN)
      ctx.stroke()
    }

    ctx.fillStyle = '#49321a'
    for (const [row, col] of STARS) {
      ctx.beginPath()
      ctx.arc(MARGIN + col * CELL, MARGIN + row * CELL, 4, 0, Math.PI * 2)
      ctx.fill()
    }

    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        const stone = snapshot.board[row]?.[col] ?? 0
        if (stone === 0) continue
        const x = MARGIN + col * CELL
        const y = MARGIN + row * CELL
        const radius = CELL * 0.43

        const gradient = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 2, x, y, radius)
        if (stone === 1) {
          gradient.addColorStop(0, '#666666')
          gradient.addColorStop(1, '#080808')
        } else {
          gradient.addColorStop(0, '#ffffff')
          gradient.addColorStop(1, '#c8c8c8')
        }
        ctx.beginPath()
        ctx.arc(x, y, radius, 0, Math.PI * 2)
        ctx.fillStyle = gradient
        ctx.fill()
        ctx.strokeStyle = stone === 1 ? '#000000' : '#8b8b8b'
        ctx.lineWidth = 1.2
        ctx.stroke()
      }
    }

    if (snapshot.lastMove) {
      const [row, col] = snapshot.lastMove
      ctx.beginPath()
      ctx.arc(MARGIN + col * CELL, MARGIN + row * CELL, 4, 0, Math.PI * 2)
      ctx.fillStyle = '#ff3d00'
      ctx.fill()
    }
  }, [snapshot.board, snapshot.lastMove])

  function handleClick(event: MouseEvent<HTMLCanvasElement>) {
    if (snapshot.finished || snapshot.turn !== snapshot.yourSide || snapshot.yourState !== 'TURN_THINKING') {
      return
    }

    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * CANVAS_SIZE
    const y = ((event.clientY - rect.top) / rect.height) * CANVAS_SIZE
    const col = Math.round((x - MARGIN) / CELL)
    const row = Math.round((y - MARGIN) / CELL)
    if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) return

    const px = MARGIN + col * CELL
    const py = MARGIN + row * CELL
    if (Math.hypot(x - px, y - py) > CELL * 0.48) return
    if ((snapshot.board[row]?.[col] ?? 0) !== 0) return

    onBuild(row, col)
  }

  return <canvas
    ref={canvasRef}
    width={CANVAS_SIZE}
    height={CANVAS_SIZE}
    onClick={handleClick}
    style={{
      width: 'min(92vw, 600px)',
      aspectRatio: '1',
      display: 'block',
      borderRadius: 8,
      boxShadow: '0 8px 30px rgba(0,0,0,0.45)',
      cursor: snapshot.turn === snapshot.yourSide && !snapshot.finished ? 'crosshair' : 'default',
      touchAction: 'manipulation',
    }}
  />
}
