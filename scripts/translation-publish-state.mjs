import { spawn } from 'node:child_process'
import { text } from 'node:stream/consumers'
import { readJSON } from '../src/lib/translations/store.mjs'
import { publishedState } from '../src/lib/translations/published-state.mjs'

// Read git output as a stream so large multilingual catalogs cannot overflow maxBuffer.
const git = spawn('git', ['show', 'HEAD:translations/catalog.json'], { stdio: ['ignore', 'pipe', 'inherit'] })
const finished = new Promise((resolve, reject) => {
  git.once('error', reject)
  git.once('close', (code, signal) => {
    if (code === 0) resolve()
    else reject(new Error(`Cannot read committed translation catalog: git exited with ${signal || code}`))
  })
})
const [source] = await Promise.all([text(git.stdout), finished])
const previous = JSON.parse(source)
const current = await readJSON('translations/catalog.json')
console.log(`published_changed=${publishedState(previous) !== publishedState(current)}`)
