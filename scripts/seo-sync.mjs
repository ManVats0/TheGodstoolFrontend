// Keeps sitemap.xml, llms.txt and each page's "dateModified" in step with the real site.
// Run by the "SEO files" workflow after every merge to main, or by hand: `node scripts/seo-sync.mjs`.
//   --check   change nothing, exit 1 if a file would change.
//
// What it does, and why:
//  - lastmod in sitemap.xml = the date a page's own source files last changed in git. Google asks for the date of the last
//    significant change, and Bing treats a full date and time as a key signal, so we write the full time. Commits made by this
//    script ("SEO files: ...") are ignored, so it never moves a date by itself.
//  - "dateModified" in each page's structured data is set to the same day, so the two never disagree.
//  - llms.txt is written from llms.template.txt plus content.json, so prices, free limits, audience and the privacy sentence
//    can never drift from the website.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const check = process.argv.includes('--check')
const content = JSON.parse(readFileSync('src/home/content.json', 'utf8'))
const SITE = content.site.url.replace('//thegodstool.com', '//www.thegodstool.com')

const sources = {
  '/': ['src/home/content.json', 'index.html'],
  '/pricing': ['src/pages/Pricing.tsx'],
  '/contact': ['src/pages/Contact.tsx'],
  '/blog': ['src/blog/posts.ts'],
  '/try.html': ['scripts/try-static.mjs'],
}
const gitDate = files => {
  try {
    const out = execFileSync(
      'git',
      ['log', '-1', '--format=%cI', '--invert-grep', '--grep=^SEO files:', '--', ...files],
      { encoding: 'utf8' }
    ).trim()
    return out || null
  } catch {
    return null
  }
}

// ---- sitemap.xml
const smOld = readFileSync('sitemap.xml', 'utf8')
const entryRe = /<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>([\s\S]*?)<\/url>/g
const entries = [...smOld.matchAll(entryRe)].map(m => ({ loc: m[1], lastmod: m[2], rest: m[3] }))
const dates = {}
for (const e of entries) {
  const path = e.loc.replace(SITE, '') || '/'
  const files = sources[path] || [path.replace(/^\//, '')]
  const d = gitDate(files)
  if (d) e.lastmod = d
  dates[path] = e.lastmod
}
const smNew = smOld.replace(entryRe, (all, loc) => {
  const e = entries.find(x => x.loc === loc)
  return `<url>\n    <loc>${loc}</loc>\n    <lastmod>${e.lastmod}</lastmod>${e.rest}</url>`
})

// ---- dateModified in structured data of the static pages
const pages = {}
for (const e of entries) {
  const path = e.loc.replace(SITE, '')
  if (path.endsWith('.html')) pages[path.slice(1)] = e.lastmod.slice(0, 10)
}
const htmlOut = {}
for (const [file, day] of Object.entries(pages)) {
  let h
  try { h = readFileSync(file, 'utf8') } catch { continue }
  const n = h.replace(/("dateModified":\s*")[^"]*(")/g, `$1${day}$2`)
  if (n !== h) htmlOut[file] = n
}

// ---- llms.txt
const lower = s => s.charAt(0).toLowerCase() + s.slice(1)
const a = content.audience.items
const AUDIENCE =
  `It is made for ${lower(a[0].title)}, who want cleaning steps they can read, edit as SQL and run again; ` +
  `for ${lower(a[1].title)}; and for ${lower(a[2].title)}, who regularly receive messy spreadsheets and exports.`
const fr = content.pricing.free.features.map((f, i) => (i === 0 ? lower(f) : f)).join(', ')
const FREE = `- Free plan: ${fr}. New accounts get a 14-day trial with every feature included, no card needed.`
const PRICES = `- Paid plans (USD per month): ${content.pricing.plans.map(p => `${p.name} $${p.price}`).join(', ')}.`
const SECURITY = `- Security: data is encrypted in transit and is not sold. ${content.site.privacyFact} See ${SITE}/privacy.html`
const llms = readFileSync('llms.template.txt', 'utf8')
  .replace('{{AUDIENCE}}', AUDIENCE)
  .replace('{{FREE}}', FREE)
  .replace('{{PRICES}}', PRICES)
  .replace('{{SECURITY}}', SECURITY)
if (/\{\{/.test(llms)) throw new Error('llms.template.txt has an unfilled placeholder')

const writes = { 'sitemap.xml': smNew, 'llms.txt': llms, ...htmlOut }
let changed = 0
for (const [f, text] of Object.entries(writes)) {
  let old = ''
  try { old = readFileSync(f, 'utf8') } catch {}
  if (old === text) continue
  changed++
  console.log((check ? 'would change ' : 'updated ') + f)
  if (!check) writeFileSync(f, text)
}
console.log(changed ? `${changed} file(s) ${check ? 'out of date' : 'updated'}` : 'SEO files are up to date')
if (check && changed) process.exit(1)
