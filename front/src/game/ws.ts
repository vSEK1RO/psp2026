import type { ClientMessage, ServerMessage } from './protocol'

type Listener = (message: ServerMessage) => void

class GameSocket {
  private ws: WebSocket | null = null
  private queue: string[] = []
  private listeners = new Set<Listener>()

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${protocol}//${window.location.host}/api/game`)
    this.ws = ws

    ws.onopen = () => {
      for (const message of this.queue.splice(0)) {
        ws.send(message)
      }
    }

    ws.onmessage = event => {
      let message: ServerMessage
      try {
        message = JSON.parse(String(event.data)) as ServerMessage
      } catch {
        return
      }
      for (const listener of this.listeners) {
        listener(message)
      }
    }

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null
        this.queue = []
        for (const listener of this.listeners) {
          listener({ type: 'disconnected' })
        }
      }
    }

    ws.onerror = () => {
      ws.close()
    }
  }

  send(message: ClientMessage) {
    this.connect()
    const payload = JSON.stringify(message)
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(payload)
    } else {
      this.queue.push(payload)
    }
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  close() {
    this.queue = []
    this.ws?.close()
    this.ws = null
  }
}

export const gameSocket = new GameSocket()
