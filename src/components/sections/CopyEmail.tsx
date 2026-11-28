'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'

export function CopyEmail({ address }: { address?: string }) {
  const [feedback, setFeedback] = useState('')
  const request = useRef(0)
  const timer = useRef<number | undefined>(undefined)

  useEffect(
    () => () => {
      request.current += 1
      window.clearTimeout(timer.current)
    },
    [],
  )

  async function copy() {
    if (!address) return
    const current = ++request.current
    window.clearTimeout(timer.current)
    let message: string
    try {
      await navigator.clipboard.writeText(address)
      message = 'Copied ✓'
    } catch {
      message = 'Copy failed'
    }
    if (request.current !== current) return
    setFeedback(message)
    timer.current = window.setTimeout(() => setFeedback(''), 1600)
  }

  return (
    <div className="home-copy">
      <Button variant="secondary" disabled={!address} onClick={copy}>
        Copy email
      </Button>
      <span role="status" data-visible={Boolean(feedback)}>
        {feedback}
      </span>
    </div>
  )
}
