// Adds one entry to src/updates.json from the text of a merged pull request.
// The PR body holds a block like this (the PR template has it ready to fill in):
//
//   <!-- update:start -->
//   Title: Short plain title
//   What changed: One or two plain sentences.
//   You can: What the person can do now.
//   Checked: What was tested, and what was NOT tested.
//   Link: /analysis            (optional, a path in the app or a full address)
//   Label: Open Analyse        (optional)
//   Replaces: planned-id       (optional, removes that "Coming next" item because it has now shipped)
//   <!-- update:end -->
//
// No block, or "Title: none", means the change is not user facing and nothing is added.
// Usage: node scripts/add-update.mjs <pr-number> <merged-at-iso>   (the PR body is read from the PR_BODY env var)
import { readFileSync, writeFileSync } from 'node:fs'

const [num, mergedAt] = process.argv.slice(2)
const body = process.env.PR_BODY || ''
const m = body.match(/<!--\s*update:start\s*-->([\s\S]*?)<!--\s*update:end\s*-->/)
if (!m) {
  console.log('No update block in the PR. Nothing added.')
  process.exit(0)
}
const fields = {}
for (const line of m[1].split(/\r?\n/)) {
  const k = line.match(/^\s*(Title|What changed|You can|Checked|Link|Label|Replaces)\s*:\s*(.*)$/i)
  if (k) fields[k[1].toLowerCase()] = k[2].trim()
}
const clean = s => (s || '').replace(/\s*[—–]\s*/g, ', ').trim()
const title = clean(fields['title'])
if (!title || /^none$/i.test(title)) {
  console.log('Title is empty or "none". Nothing added.')
  process.exit(0)
}
const text = clean(fields['what changed'])
const youCan = clean(fields['you can'])
const checked = clean(fields['checked'])
if (!text || !youCan || !checked) {
  console.log('Missing "What changed", "You can" or "Checked". Nothing added.')
  process.exit(1)
}
const file = 'src/updates.json'
let list = JSON.parse(readFileSync(file, 'utf8'))
const id = `pr-${num}`
if (list.some(u => u.id === id)) {
  console.log('Already added. Nothing to do.')
  process.exit(0)
}
const date = /^\d{4}-\d\d-\d\dT/.test(mergedAt || '') ? mergedAt : new Date().toISOString()
const entry = { id, date, title, text, youCan, checked }
if (fields['link']) {
  entry.link = fields['link']
  entry.linkLabel = clean(fields['label']) || 'Open'
}
const replaces = (fields['replaces'] || '').trim()
if (replaces) list = list.filter(u => !(u.id === replaces && u.status === 'planned'))
list.push(entry)
writeFileSync(file, JSON.stringify(list, null, 2) + '\n')
console.log(`Added update ${id}: ${title}`)
