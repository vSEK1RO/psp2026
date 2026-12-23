import { createContext, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';

import { createBrowserRouter, RouterProvider } from "react-router";
import { createTheme, CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import LoginPage from './page/Login.tsx';
import MatchPage from './page/Match.tsx';
import StartMatchPage from './page/StartMatch.tsx';
import UserProfilePage from './page/UserProfile.tsx';
import Root from './Root.tsx';
import OauthPage from './page/Oauth.tsx';
import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import LogoutPage from './page/Logout.tsx';
import LeaderboardPage from './page/Leaderboard.tsx';
import GamePage from './page/GamePage.tsx';
import type { OauthRes } from './dto.ts';
import type { Gamemode } from './game/protocol.ts';

const router = createBrowserRouter([
  {
    path: '/',
    Component: Root,
    children: [
      {
        index: true,
        Component: StartMatchPage,
      },
      {
        path: 'login',
        Component: LoginPage,
      },
      {
        path: 'user',
        Component: LeaderboardPage,
      },
      {
        path: 'match',
        Component: MatchPage,
      },
      {
        path: 'oauth/:service',
        Component: OauthPage,
      },
      {
        path: 'logout',
        Component: LogoutPage,
      },
      {
        path: 'user/:id',
        Component: UserProfilePage,
      },
      {
        path: 'game/:sessionId',
        Component: GamePage,
      }
    ]
  }
])

const darkTheme = createTheme({
  palette: {
    mode: 'dark'
  },
  typography: {
    allVariants: {
      textTransform: 'none'
    }
  }
})

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
})

type RetryRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean
}

let refreshPromise: Promise<void> | null = null

function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = api.post('/auth/refresh')
      .then(() => undefined)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

api.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    const request = error.config as RetryRequestConfig | undefined

    if (
      error.response?.status !== 401
      || !request
      || request._retry
      || request.url?.startsWith('/auth/')
    ) {
      return Promise.reject(error)
    }

    request._retry = true

    try {
      await refreshAccessToken()
      return api(request)
    } catch (refreshError) {
      if (axios.isAxiosError(refreshError) && refreshError.response?.status === 401) {
        localStorage.removeItem('user')
        window.dispatchEvent(new Event('auth:logout'))
      }
      return Promise.reject(refreshError)
    }
  },
)

export const gameNames = [
  'Russian draughts',
  'Renju',
]

export const gameModes: Gamemode[] = ['draughts', 'renju']

export function gameModeOf(game: string): Gamemode {
  return gameModes[Number(game)] ?? 'draughts'
}

type GlobCtx = {
  isMobile: boolean,
  game: string,
  setGame: (_: string) => void,
  user: OauthRes['user'] | null,
  setUser: (_: GlobCtx['user']) => void,
}

export const GlobCtx = createContext<GlobCtx | null>(null)

function GlobProvider({ children }: any) {
  const selectedGame = localStorage.getItem('game') ?? '0'
  const [game, setGame] = useState(selectedGame)
  const curUser = JSON.parse(localStorage.getItem('user') ?? 'null')
  const [user, setUser] = useState(curUser)

  useEffect(() => {
    const logout = () => setUser(null)
    window.addEventListener('auth:logout', logout)
    return () => window.removeEventListener('auth:logout', logout)
  }, [])

  return <GlobCtx value={{
    isMobile: useMediaQuery('(max-width: 768px)'),
    game,
    setGame: (game: string) => {
      localStorage.setItem('game', game)
      setGame(game)
    },
    user,
    setUser: (user: GlobCtx['user']) => {
      localStorage.setItem('user', JSON.stringify(user))
      setUser(user)
    }
  }}>
    {children}
  </GlobCtx>
}

createRoot(document.getElementById('root')!).render(
  <ThemeProvider theme={darkTheme}>
    <CssBaseline />
    <GlobProvider>
      <RouterProvider router={router} />
    </GlobProvider>
  </ThemeProvider>
)
