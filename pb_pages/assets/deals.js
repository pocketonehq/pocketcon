// Sponsor deals: the "Unlock sponsor deal" ticklers on sponsor cards and the dashboard's deal list.
// The server decides who sees a deal (offers API rules): before the con only the sponsor's own account; from the con's
// start every signed-in attendee. This script only asks for it and says why it got nothing.
;(() => {
  const start = () => {
    const { pb, esc, message } = PocketCon
    const startsAt = Date.parse(document.querySelector('[data-starts]')?.dataset.starts || '')
    const day = new Date(startsAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    const signedIn = () => pb.authStore.isValid && pb.authStore.record?.collectionName === 'users'

    // The deal's link, details and code, or null when the server won't show it to this account (yet).
    const fetchDeal = async (sponsorId) => {
      try {
        return await pb.collection('offers').getFirstListItem(pb.filter('sponsor = {:id} && active = true', { id: sponsorId }), {
          expand: 'sponsor',
          requestKey: `deal-${sponsorId}`,
        })
      } catch (err) {
        if (err?.status === 404) return null
        throw err
      }
    }

    // Before the con only the sponsor's own account gets its deal; tell it so.
    const own = (o) => o.expand?.sponsor?.user === pb.authStore.record?.id && Date.now() < startsAt
    const dealHtml = (o) => `
        <p class="deal-title">${esc(o.title)}</p>
        ${o.description ? `<p>${esc(o.description)}</p>` : ''}
        ${o.code ? `<p class="code">Code <button type="button" class="copy" data-code="${esc(o.code)}" title="Copy">${esc(o.code)}</button></p>` : ''}
        <a class="btn highlight" href="${esc(o.url)}" target="_blank" rel="noopener sponsored">${esc(o.cta || 'Get the deal')}</a>
        ${own(o) ? `<p class="hint">Your own deal: only you can see it until ${esc(day)}.</p>` : ''}`
    const lockedHtml = () =>
      Date.now() < startsAt
        ? `<p>🎟️ You're registered. Sponsor deals go live on ${esc(day)}, the day of the con. Come back then.</p>`
        : '<p>This deal isn\'t available right now.</p>'
    const registerHtml = () => {
      const next = encodeURIComponent(location.pathname + '#sponsors')
      return `<p>Sponsor deals are for registered attendees. Registration is free.</p>
        <a class="btn primary" href="/register?next=${next}">Register to unlock</a>`
    }

    const wireCopy = (root) =>
      root.querySelectorAll('.copy').forEach((b) =>
        b.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(b.dataset.code)
            b.classList.add('copied')
            setTimeout(() => b.classList.remove('copied'), 1200)
          } catch (_) {}
        })
      )

    // A tickler: click to open; what it shows depends on who's asking and when.
    document.querySelectorAll('[data-deal]').forEach((box) => {
      const btn = box.querySelector('.deal-tickler')
      const body = box.querySelector('.deal-body')
      btn.addEventListener('click', async () => {
        const open = body.hidden
        body.hidden = !open
        btn.setAttribute('aria-expanded', String(open))
        if (!open) return
        if (!signedIn()) {
          body.innerHTML = registerHtml()
          return
        }
        body.innerHTML = '<p>Checking…</p>'
        try {
          const o = await fetchDeal(box.dataset.deal)
          body.innerHTML = o ? dealHtml(o) : lockedHtml()
          if (o) btn.textContent = '🔓 Sponsor deal'
          wireCopy(body)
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

    // The dashboard's list: one row per sponsor with a deal (rendered by the server, no links), filled in with
    // whatever the API returns for this account.
    const list = document.getElementById('deal-list')
    if (list) {
      const load = async () => {
        if (!signedIn()) return
        const rows = [...list.querySelectorAll('[data-deal-row]')]
        const deals = await pb.collection('offers').getFullList({ filter: 'sponsor != "" && active = true', expand: 'sponsor', requestKey: 'deal-list' })
        const bySponsor = new Map(deals.map((o) => [o.sponsor, o]))
        rows.forEach((row) => {
          const o = bySponsor.get(row.dataset.dealRow)
          const slot = row.querySelector('.deal-body')
          slot.innerHTML = o ? dealHtml(o) : lockedHtml()
          row.classList.toggle('unlocked', !!o)
          wireCopy(slot)
        })
      }
      PocketCon.loadDeals = () => load().catch((err) => (list.innerHTML = `<li class="empty">${esc(message(err))}</li>`))
      pb.authStore.onChange(PocketCon.loadDeals)
      PocketCon.loadDeals()
    }
  }
  if (window.PocketCon?.ready) start()
  else document.addEventListener('pocketcon:ready', start)
})()
