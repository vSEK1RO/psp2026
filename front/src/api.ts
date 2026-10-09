// Shared API types

export type UserShort = {
  id: number
  name: string
  picture: string
  elo: number | null        // null when profile is hidden
  wins: number
  losses: number
  hidden: boolean
}

export type MatchSession = {
  id: number
  hostId: number
  hostName: string
  hostPicture: string
  hostElo: number | null
  gamemode: string
}

export type MatchRecord = {
  id: number
  gamemode: string
  opponentId: number
  opponentName: string
  opponentPicture: string
  result: 'win' | 'loss' | 'draw'
  playedAt: string
}
