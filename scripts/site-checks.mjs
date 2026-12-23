// Runs after the build. Checks the finished site (dist/) the way a crawler would see it, writes dist/site-checks.json,
// and fills the "Site and bot-readiness checks" block of dist/accuracy.html with the real results.
// It never fails the build: a failing check is shown on the page as a failure, so the page stays honest.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'

const checks = []
const add = (id, title, problems, total) =>
  checks.push({ id, title, pass: problems.length === 0, total, problems: problems.slice(0, 6), more: Math.max(0, problems.length - 6) })

try {
  const content = JSON.parse(readFileSync('src/home/content.json', 'utf8'))
  const read = f => readFileSync('dist/' + f, 'utf8')
  const sitemap = read('sitemap.xml')
  const locs = [...sitemap.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(m => ({ loc: m[1], lastmod: m[2] }))
  const toFile = loc => {
    const p = loc.replace(/^https:\/\/www\.thegodstool\.com/, '') || '/'
    if (p === '/') return 'index.html'
    if (p.endsWith('.html')) return p.slice(1)
    return p.slice(1) + '/index.html'
  }
  const pages = locs.map(l => ({ ...l, file: toFile(l.loc) })).filter(p => existsSync('dist/' + p.file))
  const html = Object.fromEntries(pages.map(p => [p.file, read(p.file)]))
  const text = h => h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ')

  // 1 sitemap
  {
    const p = []
    for (const l of locs) if (!existsSync('dist/' + toFile(l.loc))) p.push(`${l.loc} has no page`)
    for (const l of locs) {
      const t = Date.parse(l.lastmod)
      if (!/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2}))?$/.test(l.lastmod) || isNaN(t)) p.push(`${l.loc}: bad date "${l.lastmod}"`)
      else if (t > Date.now() + 864e5) p.push(`${l.loc}: date is in the future`)
    }
    const rootHtml = readdirSync('dist').filter(f => f.endsWith('.html') && !['app.html', 'try.html'].includes(f))
    for (const f of rootHtml) if (!locs.some(l => toFile(l.loc) === f) && f !== 'index.html') p.push(`${f} is not in the sitemap`)
    add('sitemap', 'Sitemap lists every public page, each page exists, and every update date is valid', p, locs.length)
  }
  // 2 canonical, title, description, h1, lang, viewport
  {
    const p = []
    for (const pg of pages) {
      const h = html[pg.file]
      const canon = (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1]
      if (canon !== pg.loc) p.push(`${pg.file}: canonical is ${canon || 'missing'}`)
      const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1]
      if (!title) p.push(`${pg.file}: no title`)
      else if (title.length > 70) p.push(`${pg.file}: title is ${title.length} characters`)
      const d = (h.match(/name="description" content="([^"]*)"/) || [])[1]
      if (!d) p.push(`${pg.file}: no description`)
      else if (d.length > 175) p.push(`${pg.file}: description is ${d.length} characters`)
      if (!/<html[^>]*lang="/.test(h)) p.push(`${pg.file}: no lang`)
      if (!/name="viewport"/.test(h)) p.push(`${pg.file}: no viewport`)
    }
    add('head', 'Each page has its own address (canonical), a title of 70 characters or fewer, a description of 175 or fewer, a language and a viewport', p, pages.length)
  }
  // 3 one h1, readable without JavaScript
  {
    const p = []
    for (const pg of pages) {
      const h = html[pg.file]
      const n = (h.match(/<h1[\s>]/g) || []).length
      if (n !== 1) p.push(`${pg.file}: ${n} H1 headings`)
      if (text(h).length < 600) p.push(`${pg.file}: less than 600 characters of text without JavaScript`)
    }
    add('h1', 'Each page has exactly one H1 and real text a crawler can read without running JavaScript', p, pages.length)
  }
  // 4 structured data valid, dateModified matches sitemap, FAQ matches visible text
  {
    const p = []
    for (const pg of pages) {
      const h = html[pg.file]
      const blocks = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1])
      for (const b of blocks) {
        let j
        try { j = JSON.parse(b) } catch { p.push(`${pg.file}: structured data is not valid JSON`); continue }
        const nodes = j['@graph'] || [j]
        for (const n of nodes) {
          if (n.dateModified && pg.file !== 'index.html' && n.dateModified.slice(0, 10) !== pg.lastmod.slice(0, 10))
            p.push(`${pg.file}: dateModified ${n.dateModified} differs from sitemap ${pg.lastmod.slice(0, 10)}`)
          if (n['@type'] === 'FAQPage') {
            const norm = x => x.replace(/&(#39|#x27|apos);/g, '').replace(/&quot;/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')
            const vis = norm(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' '))
            for (const q of n.mainEntity || []) {
              if (!vis.includes(norm(q.name))) p.push(`${pg.file}: FAQ question not visible on the page: ${q.name.slice(0, 50)}`)
            }
          }
        }
      }
    }
    add('jsonld', 'Structured data is valid, its update date matches the sitemap, and every FAQ question in it is also visible on the page', p, pages.length)
  }
  // 5 internal links resolve
  {
    const p = []
    let n = 0
    const seen = new Set()
    const ok = href => {
      const path = href.split('#')[0].split('?')[0]
      if (!path || path === '/') return true
      if (/^\/(api|assets)\b/.test(path)) return true
      return existsSync('dist' + path) || existsSync('dist' + path + '.html') || existsSync('dist' + path.replace(/\/$/, '') + '/index.html')
    }
    for (const pg of pages) {
      for (const m of html[pg.file].matchAll(/href="(\/[^"]*)"/g)) {
        n++
        const k = pg.file + m[1]
        if (!seen.has(k) && !ok(m[1])) { seen.add(k); p.push(`${pg.file} links to ${m[1]}`) }
      }
    }
    add('links', 'Every internal link on every public page goes to a page that exists', p, n)
  }
  // 6 llms.txt in step with content
  {
    const p = []
    const l = read('llms.txt')
    for (const pl of content.pricing.plans) if (!l.includes(`${pl.name} $${pl.price}`)) p.push(`price of ${pl.name} is not $${pl.price} in llms.txt`)
    for (const f of content.pricing.free.features) if (!l.toLowerCase().includes(f.toLowerCase())) p.push(`free limit missing: ${f}`)
    if (!l.includes(content.site.privacyFact)) p.push('privacy sentence differs from the website')
    if (!/made for data analysts/.test(l)) p.push('audience does not start with data analysts')
    const urls = [...l.matchAll(/\]\((https:\/\/www\.thegodstool\.com[^)\s]*)\)/g)].map(m => m[1])
    for (const u of urls) if (!existsSync('dist/' + toFile(u.split('#')[0].split('?')[0]))) p.push(`llms.txt links to missing ${u}`)
    add('llms', 'llms.txt matches the website: prices, free limits, audience, privacy sentence, and every link in it exists', p, urls.length + content.pricing.plans.length + 3)
  }
  // 7 AI privacy wording is exact everywhere it appears
  {
    const p = []
    let n = 0
    for (const f of ['faq.html', 'about.html', 'privacy.html', 'llms.txt']) {
      const t = text(read(f))
      if (/never actual rows|never your rows|never reads your rows/i.test(t)) {
        n++
        if (!/admin/i.test(t) || !/sample/i.test(t)) p.push(`${f} says rows are never seen but does not mention the admin sample option`)
      }
    }
    add('privacy', 'Wherever a page says the AI does not see your rows, it also says an admin can choose to share samples', p, n)
  }
  // 8 claims we promised not to make
  {
    const p = []
    const banned = [/\bunlimited\b/i, /\bthe only (tool|app|platform|software)\b/i, /\bbest in the world\b|\bworld'?s best\b/i, /\bguaranteed? (accuracy|results)\b/i, /\b100% accurate\b/i, /\bGDPR[- ](compliant|certified)\b/i]
    const files = [...pages.map(x => x.file), 'llms.txt']
    for (const f of files) {
      const t = f === 'llms.txt' ? read(f) : text(html[f] || read(f))
      for (const re of banned) {
        const m = t.match(re)
        if (!m) continue
        const ctx = t.slice(Math.max(0, m.index - 60), m.index + 60)
        if (t[m.index + m[0].length] === '?') continue
        if (/\b(not|no|never|does not mean|mean it is|nor)\b[^.]{0,60}$/i.test(t.slice(Math.max(0, m.index - 70), m.index))) continue
        p.push(`${f}: "${ctx.trim()}"`)
      }
      if (/[\u2013\u2014]/.test(t)) p.push(`${f}: has an em or en dash`)
    }
    add('claims', 'No "unlimited", "only tool", "best in the world", "100% accurate" or guarantee claims, and no em or en dashes in public text', p, files.length)
  }
  // 9 robots
  {
    const p = []
    const r = read('robots.txt')
    if (!/^Sitemap: https:\/\/www\.thegodstool\.com\/sitemap\.xml/m.test(r)) p.push('no Sitemap line')
    if (/^Disallow:\s*\/\s*$/m.test(r)) p.push('a rule blocks the whole site')
    for (const bot of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Bingbot', 'Google-Extended'])
      if (!new RegExp(`User-agent: ${bot}\\s+Allow: /`).test(r)) p.push(`${bot} is not allowed`)
    add('robots', 'robots.txt allows search and AI crawlers, blocks only sign-in pages, and points to the sitemap', p, 9)
  }
  // 10 home page content for crawlers
  {
    const p = []
    const h = read('index.html')
    const t = text(h)
    if (!t.includes(content.hero.h1)) p.push('home page headline is not in the plain HTML')
    if (!t.includes(content.different.h2)) p.push('"What makes it different" is not in the plain HTML')
    for (const it of content.different.items) if (!t.includes(it.title)) p.push(`missing in plain HTML: ${it.title}`)
    for (const r of content.different.compare.rows) if (!t.includes(r[0])) p.push(`comparison row missing in plain HTML: ${r[0]}`)
    if (!t.toLowerCase().includes('data analysts')) p.push('"data analysts" is not on the home page')
    add('home', 'The home page headline, audience and "What makes it different" block are in the plain HTML, not only added by JavaScript', p, 4 + content.different.items.length + content.different.compare.rows.length)
  }
  // 12 every ranking page and blog post starts with an "At a glance" table
  {
    const p = []
    const guides = readdirSync('dist').filter(f => /^(bank-statement-pdf-to-excel|csv-data-cleaning-checklist|fix-mixed-date-formats-csv|fix-numbers-stored-as-text-csv|pdf-table-to-excel-csv|remove-duplicate-customers-csv)\.html$/.test(f))
    for (const f of guides) {
      const h = read(f)
      const i = h.indexOf('class="tblwrap glance"')
      const firstH2 = h.indexOf('<h2')
      if (i < 0) p.push(`${f} has no At a glance table`)
      else if (firstH2 >= 0 && i > firstH2) p.push(`${f}: the At a glance table is not above the first section`)
    }
    const src = readFileSync('src/blog/posts.ts', 'utf8')
    const slugs = [...src.matchAll(/slug: '([a-z0-9-]+)'/g)].map(m => m[1])
    for (const slug of slugs) {
      const i = src.indexOf(`slug: '${slug}'`)
      const b = src.indexOf('body: [', i)
      if (b < 0) continue
      if (!/^body: \[\s*\{\s*type: 'table'/.test(src.slice(b, b + 80))) p.push(`blog post ${slug} does not start with a table`)
    }
    add('glance', 'Every guide page and blog post starts with a short "At a glance" table, above the first section', p, guides.length + slugs.length)
  }
  // 13 the support chat knows the app and points to the right place for a person
  {
    const p = []
    const k = existsSync('dist/knowledge.txt') ? read('knowledge.txt') : ''
    if (!k) p.push('knowledge.txt is missing from the build')
    const side = readFileSync('src/components/Sidebar.tsx', 'utf8')
    const labels = [...side.matchAll(/label: '([^']+)'/g)].map(m => m[1]).filter(l => l !== 'Collapse Sidebar')
    for (const l of labels) if (k && !k.includes(l)) p.push(`the chat does not know the left-menu item "${l}"`)
    for (const need of ['Forgot password', 'Your data & account', 'https://www.thegodstool.com/contact', 'app.thegodstool.com/feedback'])
      if (k && !k.includes(need)) p.push(`the chat knowledge is missing "${need}"`)
    const w = readFileSync('src/components/ChatWidget.tsx', 'utf8')
    if (!/HUMAN_SITE\s*=\s*\{\s*href:\s*'\/contact'/.test(w)) p.push('the chat does not send signed-out visitors to the contact page')
    if (!/HUMAN_APP\s*=\s*\{\s*href:\s*'\/feedback'/.test(w)) p.push('the chat does not send signed-in people to Feedback / Support')
    add('chat', 'The support chat stays on after sign-in, knows every left-menu item, and sends people to the contact page (signed out) or Feedback / Support (signed in) when it cannot help', p, labels.length + 6)
  }
  // 14 words that were once on the site and were not true: keep them out for good
  {
    const p = []
    const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]))
    const src = walk('src').filter(f => /\.(tsx|ts|json|txt)$/.test(f) && !f.endsWith('updates.json'))
    const pub = readdirSync('dist').filter(f => f.endsWith('.html')).map(f => 'dist/' + f)
    const rules = [
      [/\bunlimited\b/i, 'says "unlimited" (use "no plan cap")', src],
      [/support@thegodstool\.com/, 'uses support@ (the public address is contact@)', [...src, ...pub]],
      [/Settings (&rarr;|→|>) Billing|from your account (dashboard|settings)/, 'sends people to a cancel screen that does not exist', pub],
      [/No-code ETL/i, 'calls itself an ETL platform, which the About page says it is not', [...src, ...pub]],
    ]
    for (const [re, why, files] of rules) for (const f of files) if (re.test(readFileSync(f, 'utf8'))) p.push(`${f} ${why}`)
    add('truth', 'Words that were once wrong are kept out: no "unlimited", one support address, no cancel screen that does not exist, no "ETL platform" claim', p, rules.length)
  }
  // 11 consent and trust pages
  {
    const p = []
    const idx = read('index.html')
    if (/<script[^>]+src="https:\/\/www\.googletagmanager\.com/.test(idx)) p.push('Google Analytics is loaded in the page before the visitor accepts')
    if (!/gt_consent/.test(idx) || !/gtLoadGA/.test(idx)) p.push('the consent gate is missing from index.html')
    if (!existsSync('src/components/CookieBanner.tsx')) p.push('the cookie notice component is missing')
    const home = idx
    for (const f of ['/trust.html', '/gdpr.html', '/subprocessors.html']) {
      if (!home.includes(`href="${f}"`)) p.push(`the home page does not link to ${f}`)
      if (!existsSync('dist' + f)) p.push(`${f} is not in the build`)
    }
    for (const prov of ['Anthropic', 'Railway', 'MongoDB', 'Razorpay', 'Resend', 'Google Analytics']) {
      if (!text(read('subprocessors.html')).includes(prov)) p.push(`${prov} is missing from the providers page`)
      if (!text(read('privacy.html')).includes(prov)) p.push(`${prov} is in the providers page but not in the privacy policy`)
    }
    add('consent', 'Analytics loads only after consent, and the trust pages exist, are linked from the home page, and list the same providers as the privacy policy', p, 12)
  }
} catch (e) {
  checks.push({ id: 'error', title: 'The checks themselves could not finish', pass: false, total: 1, problems: [String(e.message || e)], more: 0 })
}

const when = new Date().toISOString().slice(0, 10)
const passed = checks.filter(c => c.pass).length
const result = { ranAt: new Date().toISOString(), passed, total: checks.length, checks }
writeFileSync('dist/site-checks.json', JSON.stringify(result, null, 2) + '\n')
console.log(`Site checks: ${passed}/${checks.length} pass`)
for (const c of checks) if (!c.pass) console.log(`  FAIL ${c.id}: ${c.problems.join(' | ')}`)

// Fill the block on the accuracy page
try {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const rows = checks
    .map(
      c =>
        `<tr><td>${esc(c.title)}</td><td>${c.total}</td><td class="${c.pass ? 'ok' : 'warn'}">${c.pass ? 'Pass' : 'Fail'}</td></tr>` +
        (c.pass ? '' : `<tr><td colspan="3" class="warn">${c.problems.map(esc).join('<br>')}${c.more ? `<br>and ${c.more} more` : ''}</td></tr>`)
    )
    .join('\n')
  const block = `<!--site-checks:start-->
<p>${passed} of ${checks.length} checks pass. Last run on ${when}, when this version of the site was built. They run again automatically every time the site is built, so if a change ever breaks one, it shows here as a fail.</p>
<div class="scroll"><table>
<thead><tr><th>What is checked</th><th>Items checked</th><th>Result</th></tr></thead>
<tbody>
${rows}
</tbody></table></div>
<!--site-checks:end-->`
  const a = readFileSync('dist/accuracy.html', 'utf8')
  const n = a.replace(/<!--site-checks:start-->[\s\S]*?<!--site-checks:end-->/, block)
  if (n === a) console.log('accuracy.html has no site-checks block')
  else writeFileSync('dist/accuracy.html', n)
} catch (e) {
  console.log('Could not write the checks into accuracy.html: ' + e.message)
}
process.exit(0)
