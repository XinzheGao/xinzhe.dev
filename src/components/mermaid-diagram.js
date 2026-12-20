'use client'

import { useEffect, useRef, useState } from 'react'
import { usePreferences } from '@/components/preferences'
import { renderDiagram } from '@/lib/render-diagram.mjs'

const labels = {
  'zh-CN': ['正在绘制图表…', '查看源码', '无法显示图表，以下为源码。', 'Mermaid 图表'],
  ja: ['図を描画中…', 'ソースを表示', '図を表示できないため、ソースを表示します。', 'Mermaid 図'],
  en: ['Rendering diagram…', 'View source', 'Diagram unavailable. Showing source.', 'Mermaid diagram']
}

export function MermaidDiagram({ code, children }) {
  const { theme, locale } = usePreferences()
  const [loading, source, error, alt] = labels[locale] || labels.en
  const container = useRef(null)
  const [diagram, setDiagram] = useState(null)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    let request
    function draw() {
      request?.abort()
      request = new AbortController()
      const { signal } = request
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      renderDiagram(code, dark, signal).then(
        image => { if (!signal.aborted) setDiagram(image) },
        () => { if (!signal.aborted) setDiagram({ failed: true }) }
      )
    }
    function start() {
      draw()
      if (theme === 'system') media.addEventListener('change', draw)
    }
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect()
        start()
      }
    })
    if (observer) observer.observe(container.current)
    else start()
    return () => {
      observer?.disconnect()
      request?.abort()
      media.removeEventListener('change', draw)
    }
  }, [code, theme])

  if (diagram?.failed) return (
    <div ref={container}>
      <p role="status" className="mb-2 text-sm text-gray-500 dark:text-zinc-400">{error}</p>
      {children}
    </div>
  )

  return (
    <div ref={container} className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="overflow-x-auto p-4" tabIndex={0} role="region" aria-label={alt}>
        {diagram ? (
          <img
            src={diagram.url}
            alt={diagram.label || alt}
            draggable={false}
            onError={() => setDiagram({ failed: true })}
            className="mx-auto h-auto max-w-none rounded-none border-0"
            style={{ width: diagram.width, maxWidth: 'max(100%, ' + Math.round(diagram.width * 0.84) + 'px)' }}
          />
        ) : (
          <div role="status" className="grid min-h-28 place-items-center text-sm text-gray-500 dark:text-zinc-400">{loading}</div>
        )}
      </div>
      <details className="border-t border-gray-200 dark:border-zinc-800">
        <summary className="cursor-pointer px-4 py-2 text-xs text-gray-500 transition-colors hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100">{source}</summary>
        <div className="px-3 pb-3">{children}</div>
      </details>
    </div>
  )
}
