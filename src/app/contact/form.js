'use client'

import { useRef, useState } from 'react'

const field = 'block w-full mt-1.5 rounded-lg border bg-transparent px-3 py-2 text-base font-normal focus:outline-2 focus:outline-offset-2'

export default function ContactForm({ labels: t }) {
  const [state, setState] = useState('')
  const [count, setCount] = useState(0)
  const id = useRef(null)
  const pending = state === 'sending'

  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setState('sending')
    try {
      id.current ??= crypto.randomUUID()
      const response = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, id: id.current })
      })
      if (response.ok && (await response.json()).received) setState('thanks')
      else setState(response.status === 429 ? 'busy' : response.status === 400 ? 'invalid' : 'error')
    } catch {
      setState('error')
    }
  }

  if (state === 'thanks') return (
    <p role="status" className="motion-safe:animate-in motion-safe:fade-in">{t.note}</p>
  )

  return (
    <form method="post" action="/api/contact" onSubmit={submit} onChange={() => { id.current = null }}>
      <fieldset disabled={pending} className="grid min-w-0 gap-5 text-sm font-medium">
        <input hidden name="website" autoComplete="off" tabIndex={-1} />
        <label>{t.name}<input className={field} name="name" autoComplete="nickname" maxLength={80} required /></label>
        <label>{t.email}<input className={field} name="email" type="email" autoComplete="email" maxLength={254} required /></label>
        <label>
          <span className="flex justify-between">{t.body}<span className="text-xs font-normal text-zinc-500 tabular-nums dark:text-zinc-400">{count} / 3000</span></span>
          <textarea className={field} rows={7} name="message" required maxLength={3000} onChange={e => setCount(e.target.value.length)} />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button type="submit" className="ml-auto rounded-lg border border-zinc-300 bg-transparent px-5 py-2.5 text-zinc-900 transition-colors duration-200 enabled:hover:border-zinc-400 enabled:hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-100 dark:enabled:hover:border-zinc-500 dark:enabled:hover:bg-zinc-900">
            {pending ? t.sending : t.send}
          </button>
        </div>
      </fieldset>
      <div role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">{!pending && t[state]}</div>
    </form>
  )
}
