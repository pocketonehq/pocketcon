// After-hours deep dive votes: the "👍 N" controls from _private/dive-votes.ejs.
// The page renders every count on the server, and each control is a link to register. For a signed-in attendee this
// turns each into a toggle: their own votes show as pressed, and a tap adds or takes back a vote on their users record
// (users.deep_dives), moving the count by one right away.
;(() => {
  const start = () => {
    const { pb, message } = PocketCon
    const lists = [...document.querySelectorAll('[data-dives]')]
    if (!lists.length) return
    const controls = () => lists.flatMap((l) => [...l.querySelectorAll('[data-vote]')])
    const statuses = () => document.querySelectorAll('[data-dive-status]')
    const say = (text) => statuses().forEach((s) => (s.textContent = text))
    const signedIn = () => pb.authStore.isValid && pb.authStore.record?.collectionName === 'users'
    let mine = new Set()
    let saving = Promise.resolve()

    const paint = (el) => {
      const on = signedIn() && mine.has(el.dataset.vote)
      const votes = Number(el.dataset.votes) || 0
      const title = el.closest('[data-dive]')?.querySelector('b')?.textContent || ''
      el.querySelector('[data-count]').textContent = votes
      el.classList.toggle('on', on)
      if (signedIn()) {
        el.setAttribute('role', 'button')
        el.setAttribute('aria-pressed', on ? 'true' : 'false')
        el.title = on ? 'You voted. Tap to take it back.' : 'Vote for this one'
        el.setAttribute('aria-label', `${votes} ${votes === 1 ? 'vote' : 'votes'}. ${on ? 'Remove your vote for' : 'Vote for'} ${title}`)
      } else {
        el.removeAttribute('role')
        el.removeAttribute('aria-pressed')
        el.title = 'Register to vote'
        el.setAttribute('aria-label', `${votes} ${votes === 1 ? 'vote' : 'votes'}. Register to vote for ${title}`)
      }
    }
    const paintAll = () => controls().forEach(paint)

    const load = async () => {
      mine = new Set()
      if (signedIn()) {
        const me = await pb.collection('users').getOne(pb.authStore.record.id, { fields: 'id,deep_dives', requestKey: 'my-dives' })
        mine = new Set(me.deep_dives || [])
      }
      paintAll()
    }

    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-dives] [data-vote]')
      if (!el || !signedIn()) return // signed out: follow the link to register
      e.preventDefault()
      const id = el.dataset.vote
      const on = !mine.has(id)
      // The same topic can be on the page more than once; move every copy of its count.
      const bump = (add) => {
        add ? mine.add(id) : mine.delete(id)
        controls()
          .filter((c) => c.dataset.vote === id)
          .forEach((c) => {
            c.dataset.votes = Math.max(0, (Number(c.dataset.votes) || 0) + (add ? 1 : -1))
            paint(c)
          })
      }
      bump(on)
      const deep_dives = [...mine]
      say('Saving…')
      // One save at a time, each with the whole current set, so quick taps land in order.
      saving = saving.then(async () => {
        try {
          await pb.collection('users').update(pb.authStore.record.id, { deep_dives }, { requestKey: null })
          say(on ? 'Vote saved. Thanks! The most wanted go first.' : 'Vote taken back.')
        } catch (err) {
          bump(!on)
          say(message(err))
        }
      })
    })

    pb.authStore.onChange(() => load().catch((err) => say(message(err))))
    load().catch((err) => say(message(err)))
  }
  if (window.PocketCon?.ready) start()
  else document.addEventListener('pocketcon:ready', start)
})()
