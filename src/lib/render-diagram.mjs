// Mermaid has process-wide configuration. Keep initialize + render atomic across
// multiple blocks and theme changes, including when React replays an effect.
let queue = Promise.resolve()
let serial = 0

export function renderDiagram(source, dark, signal) {
  const render = async () => {
    if (signal.aborted) return
    const [{ default: mermaid }] = await Promise.all([import('mermaid'), document.fonts.ready])
    if (signal.aborted) return

    const text = dark ? '#f4f4f5' : '#18181b'
    const fill = dark ? '#27272a' : '#f4f4f5'
    const stroke = dark ? '#a1a1aa' : '#71717a'
    const background = dark ? '#09090b' : '#ffffff'
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      htmlLabels: false,
      theme: dark ? 'dark' : 'default',
      fontFamily: 'system-ui, "PingFang SC", "Hiragino Sans", sans-serif',
      themeVariables: {
        darkMode: dark, background, textColor: text, primaryTextColor: text,
        primaryColor: fill, primaryBorderColor: stroke, lineColor: stroke,
        mainBkg: fill, nodeBorder: stroke, nodeTextColor: text, edgeLabelBackground: background,
        actorBkg: fill, actorBorder: stroke, actorTextColor: text, signalColor: text, signalTextColor: text
      },
      flowchart: { htmlLabels: false, curve: 'basis', nodeSpacing: 28, rankSpacing: 40 }
    })

    // Measure outside closed details and the animated article layout. Never
    // mount the returned SVG as active markup in the article.
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none'
    document.body.append(host)
    try {
      const { svg } = await mermaid.render('articleDiagram' + ++serial, source, host)
      const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
      if (root.localName !== 'svg') throw new Error('Invalid diagram')
      const width = root.viewBox.baseVal.width || 640
      return {
        url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
        label: root.querySelector('title, desc')?.textContent,
        width: Math.ceil(width)
      }
    } finally {
      host.remove()
    }
  }
  const result = queue.then(render)
  queue = result.catch(() => {})
  return result
}
