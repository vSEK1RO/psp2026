import { useEffect, useRef, useState, type MouseEvent } from 'react'
import type { Coord, GameSnapshot } from './protocol'

const SIZE = 8
const CANVAS_SIZE = 560
const CELL = CANVAS_SIZE / SIZE

function isOwnPiece(piece: number, side: 1 | 2) {
  return side === 1 ? piece === 1 || piece === 2 : piece === 3 || piece === 4
}

function isKing(piece: number) {
  return piece === 2 || piece === 4
}

export default function DraughtsCanvas({
  snapshot,
  onMove,
}: {
  snapshot: GameSnapshot
  onMove: (from: Coord, to: Coord) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [selected, setSelected] = useState<Coord | null>(null)

  useEffect(() => {
    setSelected(snapshot.continuation)
  }, [snapshot.continuation, snapshot.turn])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)

    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        const x = col * CELL
        const y = row * CELL
        ctx.fillStyle = (row + col) % 2 === 0 ? '#e8d3b0' : '#7a4a2b'
        ctx.fillRect(x, y, CELL, CELL)

        if (selected && selected[0] === row && selected[1] === col) {
          ctx.fillStyle = 'rgba(76, 175, 80, 0.55)'
          ctx.fillRect(x, y, CELL, CELL)
        }
        if (snapshot.lastMove && snapshot.lastMove[0] === row && snapshot.lastMove[1] === col) {
          ctx.strokeStyle = 'rgba(255, 193, 7, 0.95)'
          ctx.lineWidth = 4
          ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6)
        }
        if (snapshot.continuation && snapshot.continuation[0] === row && snapshot.continuation[1] === col) {
          ctx.strokeStyle = '#ff5722'
          ctx.lineWidth = 5
          ctx.strokeRect(x + 4, y + 4, CELL - 8, CELL - 8)
        }
      }
    }

    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        const piece = snapshot.board[row]?.[col] ?? 0
        if (piece === 0) continue
        const cx = col * CELL + CELL / 2
        const cy = row * CELL + CELL / 2
        const radius = CELL * 0.34

        ctx.beginPath()
        ctx.arc(cx, cy, radius, 0, Math.PI * 2)
        ctx.fillStyle = piece <= 2 ? '#f5efe2' : '#2a1c14'
        ctx.fill()
        ctx.lineWidth = 4
        ctx.strokeStyle = piece <= 2 ? '#a89f8f' : '#000000'
        ctx.stroke()

        if (isKing(piece)) {
          ctx.beginPath()
          ctx.arc(cx, cy, radius * 0.58, 0, Math.PI * 2)
          ctx.strokeStyle = '#e6a817'
          ctx.lineWidth = 4
          ctx.stroke()
        }
      }
    }
  }, [snapshot.board, snapshot.continuation, snapshot.lastMove, selected])

  function handleClick(event: MouseEvent<HTMLCanvasElement>) {
    if (snapshot.finished || snapshot.turn !== snapshot.yourSide || snapshot.yourState !== 'TURN_THINKING') {
      return
    }

    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const col = Math.floor(((event.clientX - rect.left) / rect.width) * SIZE)
    const row = Math.floor(((event.clientY - rect.top) / rect.height) * SIZE)
    if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) return

    const piece = snapshot.board[row]?.[col] ?? 0
    const canSelect = isOwnPiece(piece, snapshot.yourSide)
      && (!snapshot.continuation || (snapshot.continuation[0] === row && snapshot.continuation[1] === col))

    if (canSelect) {
      setSelected([row, col])
      return
    }

    if (selected) {
      if (selected[0] === row && selected[1] === col) {
        setSelected(null)
        return
      }
      onMove(selected, [row, col])
      setSelected(null)
    }
  }

  return <canvas
    ref={canvasRef}
    width={CANVAS_SIZE}
    height={CANVAS_SIZE}
    onClick={handleClick}
    style={{
      width: 'min(92vw, 560px)',
      aspectRatio: '1',
      display: 'block',
      borderRadius: 8,
      boxShadow: '0 8px 30px rgba(0,0,0,0.45)',
      cursor: snapshot.turn === snapshot.yourSide && !snapshot.finished ? 'pointer' : 'default',
      touchAction: 'manipulation',
    }}
  />
}
