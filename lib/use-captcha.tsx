'use client'

import { useState } from 'react'
import { Turnstile } from './turnstile-widget'

// Token Turnstile hanya sekali pakai: panggil reset() setelah setiap percobaan
export function useCaptcha() {
  const [token, setToken] = useState('')
  const [round, setRound] = useState(0)
  const reset = () => {
    setToken('')
    setRound((n) => n + 1)
  }
  return { token, reset, widget: <Turnstile key={round} onToken={setToken} /> }
}
