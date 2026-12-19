'use client'

import { useRef, useState } from 'react'
import { ArrowUpRightIcon, MailCheckIcon, MailIcon } from 'lucide-react'

const field = 'block w-full mt-1.5 rounded-lg border bg-transparent px-3 py-2 text-base font-normal placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-2 focus:outline-offset-2'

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
    <div role="status" className="space-y-3 border-t pt-6 motion-safe:animate-in motion-safe:fade-in">
      <div className="flex items-center gap-2 font-medium"><MailCheckIcon size={18} />{t.thanks}</div>
      <p>{t.note}</p>
      <button className="text-sm underline underline-offset-4" onClick={() => {
        id.current = null
        setCount(0)
        setState('')
      }}>{t.again}</button>
    </div>
  )

  return (
    <form method="post" action="/api/contact" onSubmit={submit} onChange={() => { id.current = null }}>
      <p>{t.description}</p>
      <fieldset disabled={pending} className="mt-7 grid min-w-0 gap-5 text-sm font-medium">
        <input hidden name="website" autoComplete="off" tabIndex={-1} />
        <label>{t.name}<input className={field} name="name" autoComplete="name" maxLength={80} required placeholder={t.hint} /></label>
        <label>{t.email}<input className={field} name="email" type="email" autoComplete="email" maxLength={254} required placeholder={t.reply} /></label>
        <label>
          <span className="flex justify-between">{t.body}<span className="text-xs font-normal text-zinc-500 tabular-nums dark:text-zinc-400">{count} / 3000</span></span>
          <textarea className={field} rows={7} name="message" required maxLength={3000} placeholder={t.start} onChange={e => setCount(e.target.value.length)} />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="min-w-48 flex-1 text-xs leading-relaxed font-normal text-gray-600 dark:text-zinc-400">{t.privacy}</span>
          <button type="submit" className="ml-auto inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-white transition-opacity hover:opacity-80 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950">
            {pending ? <>{t.sending}<MailIcon size={16} className="motion-safe:animate-pulse" /></> : <>{t.send}<ArrowUpRightIcon size={16} /></>}
          </button>
        </div>
      </fieldset>
      <div role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">{!pending && t[state]}</div>
    </form>
  )
}
