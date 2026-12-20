'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { isRebuilt } from '@/lib/rebuild'
import { completeCommand, runCommand, type TerminalLine } from './commands'
import './terminal.css'

type Entry = { command: string; lines: readonly TerminalLine[] }

export function TerminalPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const [entries, setEntries] = useState<readonly Entry[]>([])
  const [value, setValue] = useState('')
  const [history, setHistory] = useState<readonly string[]>([])
  const [historyIndex, setHistoryIndex] = useState<number | null>(null)
  const draft = useRef('')

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    input.current?.focus({ preventScroll: true })
    return () => element.close()
  }, [])

  useEffect(() => {
    const element = log.current
    element?.scrollTo(0, element.scrollHeight)
  }, [entries])

  function close() {
    dialog.current?.close()
    onClose()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const command = value.trim()
    if (!command) return

    setValue('')
    setHistory([...history, command])
    setHistoryIndex(null)
    const result = runCommand(command)

    if ('navigate' in result) {
      close()
      if (isRebuilt(result.navigate)) window.location.assign(result.navigate)
      else router.push(result.navigate)
    } else if ('clear' in result) {
      setEntries([])
    } else {
      setEntries([...entries, { command, lines: result.lines }])
      if (result.mailto) window.location.assign(result.mailto)
    }
  }

  function handleInputKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return

    if (event.key === 'Tab' && !event.shiftKey) {
      const completion = completeCommand(value)
      if (completion) {
        event.preventDefault()
        setValue(completion)
        return
      }
    }

    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    if (!history.length || (historyIndex === null && event.key === 'ArrowDown'))
      return

    event.preventDefault()
    if (historyIndex === null) draft.current = value
    const next =
      (historyIndex ?? history.length) + (event.key === 'ArrowUp' ? -1 : 1)
    const index = Math.max(0, Math.min(next, history.length))
    setHistoryIndex(index === history.length ? null : index)
    setValue(history[index] ?? draft.current)
  }

  function trapFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab' || event.defaultPrevented) return

    if (event.shiftKey && event.target === closeButton.current) {
      event.preventDefault()
      input.current?.focus()
    } else if (!event.shiftKey && event.target === input.current) {
      event.preventDefault()
      closeButton.current?.focus()
    }
  }

  return (
    <dialog
      ref={dialog}
      className="terminal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="terminal-title"
      onKeyDown={trapFocus}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <div className="terminal-bar">
        <h2 id="terminal-title">Terminal</h2>
        <button ref={closeButton} type="button" onClick={close}>
          Close terminal <kbd>Esc</kbd>
        </button>
      </div>
      <div
        ref={log}
        className="terminal-log"
        role="log"
        aria-live="polite"
        aria-label="Terminal output"
        tabIndex={0}
      >
        <p className="terminal-hint">
          Type <kbd>help</kbd> for commands.
        </p>
        {entries.map(({ command, lines }, index) => (
          <div className="terminal-entry" key={index}>
            <p className="terminal-hint">
              <span aria-hidden="true">&gt; </span>
              {command}
            </p>
            {lines.map(({ text, href }) => (
              <p key={text}>
                {href?.startsWith('/') && !isRebuilt(href) ? (
                  <Link href={href} prefetch={false} onNavigate={close}>
                    {text}
                  </Link>
                ) : href ? (
                  <a href={href}>{text}</a>
                ) : (
                  text
                )}
              </p>
            ))}
          </div>
        ))}
      </div>
      <form className="terminal-prompt" onSubmit={submit}>
        <span className="terminal-caret" aria-hidden="true">
          &gt;_
        </span>
        <input
          ref={input}
          aria-label="Terminal command"
          autoCapitalize="none"
          autoComplete="off"
          enterKeyHint="go"
          spellCheck={false}
          value={value}
          onChange={(event) => {
            setHistoryIndex(null)
            setValue(event.target.value)
          }}
          onKeyDown={handleInputKey}
        />
      </form>
    </dialog>
  )
}
