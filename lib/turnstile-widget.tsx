'use client'

import Script from 'next/script'
import { useRef } from 'react'

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string
      reset: (id?: string) => void
    }
  }
}

export function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const box = useRef<HTMLDivElement>(null)

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => {
          if (!box.current || box.current.childElementCount) return
          window.turnstile?.render(box.current, {
            sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
            size: 'flexible',
            callback: onToken,
            'expired-callback': () => onToken(''),
            'error-callback': () => onToken(''),
          })
        }}
      />
      <div ref={box} className="flex min-h-[65px] justify-center" />
    </>
  )
}
