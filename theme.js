/* Light / dark switch. Light is the default. The choice is saved in a cookie shared by thegodstool.com and app.thegodstool.com.
   Light mode flips the colours of the whole page (and re-flips photos and video). */
(function () {
  // The signed-in app (app.thegodstool.com) serves the same files as the main site. Keep all of it out of search.
  if (/^app\./.test(location.hostname)) {
    var m = document.querySelector('meta[name="robots"]') || document.head.appendChild(document.createElement('meta'))
    m.setAttribute('name', 'robots'); m.setAttribute('content', 'noindex, nofollow')
    var c = document.querySelector('link[rel="canonical"]'); if (c) c.remove()
  }
  var KEY = 'gt-theme-v2'
  var root = document.documentElement
  var host = location.hostname
  var shared = host === 'thegodstool.com' || host.slice(-16) === '.thegodstool.com'
  function fromCookie() {
    var m = document.cookie.match(/(?:^|; )gt-theme2=(light|dark)/)
    return m ? m[1] : null
  }
  function fromStore() {
    try { return localStorage.getItem(KEY) } catch (e) { return null }
  }
  function current() {
    var v = fromCookie() || fromStore()
    return v === 'dark' ? 'dark' : 'light'
  }
  function save(mode) {
    try { localStorage.setItem(KEY, mode) } catch (e) {}
    // One cookie for thegodstool.com and app.thegodstool.com, so both sites share the choice.
    document.cookie = 'gt-theme2=' + mode + ';path=/;max-age=31536000;SameSite=Lax' +
      (shared ? ';domain=.thegodstool.com' : '') + (location.protocol === 'https:' ? ';Secure' : '')
  }
  function apply(mode) {
    root.classList.toggle('gt-light', mode === 'light')
    root.style.colorScheme = mode === 'light' ? 'light' : 'dark'
  }
  function isLight() { return root.classList.contains('gt-light') }
  function toggle() {
    var next = isLight() ? 'dark' : 'light'
    apply(next)
    save(next)
    window.dispatchEvent(new Event('gt-theme-change'))
  }
  window.gtTheme = { isLight: isLight, toggle: toggle }
  apply(current())
  // Another tab, or the other site, changed the choice: follow it when this tab is used again.
  window.addEventListener('focus', function () {
    var m = current()
    if ((m === 'light') !== isLight()) {
      apply(m)
      window.dispatchEvent(new Event('gt-theme-change'))
    }
  })

  var css =
    'html.gt-light{filter:invert(1) hue-rotate(180deg);background:#07050f}' +
    'html.gt-light img,html.gt-light video,html.gt-light picture,html.gt-light iframe{filter:invert(1) hue-rotate(180deg)}' +
    '#gt-theme-btn{position:fixed;left:16px;bottom:16px;z-index:2147483000;width:42px;height:42px;border-radius:50%;' +
    'border:1px solid rgba(167,139,250,.45);background:#14102b;color:#e9e3ff;cursor:pointer;display:flex;align-items:center;' +
    'justify-content:center;padding:0;box-shadow:0 4px 16px rgba(0,0,0,.35)}' +
    '#gt-theme-btn:hover{background:#1d1840}#gt-theme-btn:focus-visible{outline:2px solid #a78bfa;outline-offset:2px}' +
    '#gt-theme-btn svg{width:20px;height:20px}' +
    'body:has(.gt-theme-inline) #gt-theme-btn{display:none}' +
    '@media print{#gt-theme-btn{display:none}}'
  var st = document.createElement('style')
  st.textContent = css
  ;(document.head || root).appendChild(st)

  var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
  var MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'

  function mount() {
    if (document.getElementById('gt-theme-btn')) return
    var b = document.createElement('button')
    b.id = 'gt-theme-btn'
    b.type = 'button'
    function paint() {
      var light = root.classList.contains('gt-light')
      b.innerHTML = light ? MOON : SUN
      b.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode')
      b.title = light ? 'Dark mode' : 'Light mode'
    }
    b.addEventListener('click', toggle)
    window.addEventListener('gt-theme-change', paint)
    paint()
    document.body.appendChild(b)
  }
  if (document.body) mount()
  else document.addEventListener('DOMContentLoaded', mount)
})()
