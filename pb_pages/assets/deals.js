// Sponsor deals: the "Unlock sponsor deal" ticklers on sponsor cards and the dashboard's deal list.
// Every sponsor shows one, locked for everyone (the sponsor included) until the con starts, whether or not a deal is
// behind it. The offers API rules are what keep the links secret (before the con only the sponsor's own account and
// superusers can read one); this script only asks for them once the con is live and says why it got nothing.
;(() => {
  const start = () => {
    const { pb, esc, message } = PocketCon
    const startsAt = Date.parse(document.querySelector('[data-starts]')?.dataset.starts || '')
    const day = new Date(startsAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    const live = () => Date.now() >= startsAt
    const signedIn = () => pb.authStore.isValid && pb.authStore.record?.collectionName === 'users'

    const dealHtml = (o) => `
        ${o.description ? `<p>${esc(o.description)}</p>` : ''}
        <a class="btn highlight" href="${esc(o.url)}" target="_blank" rel="noopener sponsored">${esc(o.cta || 'Get the deal')}</a>`
    const lockedHtml = () => `<p>🎟️ You're registered. Sponsor deals go live on ${esc(day)}, the day of the con. Come back then.</p>`
    // No URL entered: point people at the sponsor instead.
    const noDealHtml = (el) => {
      const { name, url } = el.dataset
      const who = url ? `<a href="${esc(url)}" target="_blank" rel="noopener sponsored">${esc(name)}</a>` : esc(name)
      return `<p>Please contact ${who} for details.</p>`
    }
    const registerHtml = () => {
      const next = encodeURIComponent(location.pathname + '#sponsors')
      return `<p>Sponsor deals are for registered attendees. Registration is free.</p>
        <a class="btn primary" href="/register?next=${next}">Register to unlock</a>`
    }

    // The live deals this account can read, by sponsor id.
    const fetchDeals = async (key) => {
      const deals = await pb.collection('offers').getFullList({ filter: 'sponsor != ""', requestKey: key })
      return new Map(deals.map((o) => [o.sponsor, o]))
    }

    // A tickler: click to open; what it shows depends on who's asking and when.
    document.querySelectorAll('[data-deal]').forEach((box) => {
      const btn = box.querySelector('.deal-tickler')
      const body = box.querySelector('.deal-body')
      btn.addEventListener('click', async () => {
        const open = body.hidden
        body.hidden = !open
        btn.setAttribute('aria-expanded', String(open))
        if (!open) return
        if (!signedIn()) return (body.innerHTML = registerHtml())
        if (!live()) return (body.innerHTML = lockedHtml())
        body.innerHTML = '<p>Checking…</p>'
        try {
          const o = (await fetchDeals(`deal-${box.dataset.deal}`)).get(box.dataset.deal)
          body.innerHTML = o ? dealHtml(o) : noDealHtml(box)
          if (o) btn.textContent = '🔓 Sponsor deal'
        } catch (err) {
          body.innerHTML = `<p>${esc(message(err))}</p>`
        }
      })
    })
    // Signing in or out elsewhere on the page closes open ticklers, so they never show the other state.
    pb.authStore.onChange(() =>
      document.querySelectorAll('[data-deal] .deal-body').forEach((b) => {
        b.hidden = true
        b.previousElementSibling.setAttribute('aria-expanded', 'false')
      })
    )

    // The dashboard's list: one row per sponsor (rendered by the server, no links), locked until the con starts.
    const list = document.getElementById('deal-list')
    if (list) {
      const load = async () => {
        if (!signedIn()) return
        const rows = [...list.querySelectorAll('[data-deal-row]')]
        const deals = live() ? await fetchDeals('deal-list') : new Map()
        rows.forEach((row) => {
          const o = deals.get(row.dataset.dealRow)
          row.querySelector('.deal-body').innerHTML = !live() ? lockedHtml() : o ? dealHtml(o) : noDealHtml(row)
        })
      }
      const reload = () => load().catch((err) => (list.innerHTML = `<li class="empty">${esc(message(err))}</li>`))
      pb.authStore.onChange(reload)
      reload()
    }
  }
  if (window.PocketCon?.ready) start()
  else document.addEventListener('pocketcon:ready', start)
})()
