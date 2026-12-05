// After-hours deep dive votes: the "👍 N" controls from _private/dive-votes.ejs.
// The page renders every count on the server, and each control is a link to register. For a signed-in attendee this
// turns each into a toggle: their own votes show as pressed, and a tap adds or takes back a vote on their users record
// (users.deep_dives), moving the count by one right away. Each attendee gets data-max votes (3): once they're spent,
// the other topics dim, and tapping one says to take a vote back first instead of saving.
;(() => {
  const start = () => {
    const { pb, message } = PocketCon
    const lists = [...document.querySelectorAll('[data-dives]')]
    if (!lists.length) return
    const controls = () => lists.flatMap((l) => [...l.querySelectorAll('[data-vote]')])
    const statuses = () => document.querySelectorAll('[data-dive-status]')
    const say = (text) => statuses().forEach((s) => (s.textContent = text))
    const signedIn = () => pb.authStore.isValid && pb.authStore.record?.collectionName === 'users'
    const max = Number(lists[0].dataset.max) || 3
    let mine = new Set()
    const left = () => max - mine.size
    // The banner shows the count, so the status line only says what a tap does next.
    const tally = () =>
      left() > 0 ? 'Tap a 👍 again to take it back.' : 'Tap one of yours to take it back and vote for another.'
    let saving = Promise.resolve()

    const paint = (el) => {
      const on = signedIn() && mine.has(el.dataset.vote)
      const votes = Number(el.dataset.votes) || 0
      const title = el.closest('[data-dive]')?.querySelector('b')?.textContent || ''
      el.querySelector('[data-count]').textContent = votes
      const spent = signedIn() && !on && left() <= 0
      el.classList.toggle('on', on)
      el.classList.toggle('spent', spent)
      if (signedIn()) {
        el.setAttribute('role', 'button')
        el.setAttribute('aria-pressed', on ? 'true' : 'false')
        el.title = on ? 'You voted. Tap to take it back.' : spent ? `You've used all ${max} votes` : 'Vote for this one'
        if (spent) el.setAttribute('aria-disabled', 'true')
        else el.removeAttribute('aria-disabled')
        el.setAttribute('aria-label', `${votes} ${votes === 1 ? 'vote' : 'votes'}. ${on ? 'Remove your vote for' : 'Vote for'} ${title}`)
      } else {
        el.removeAttribute('role')
        el.removeAttribute('aria-pressed')
        el.removeAttribute('aria-disabled')
        el.title = 'Register to vote'
        el.setAttribute('aria-label', `${votes} ${votes === 1 ? 'vote' : 'votes'}. Register to vote for ${title}`)
      }
    }
    // Signed out, the tokens stay full (nothing spent) and only the signed-in half of the banner has a count to move.
    const meter = () => {
      document.querySelectorAll('[data-vote-meter]').forEach((m) => {
        const n = left()
        m.querySelector('[data-left]').textContent = n
        m.querySelector('[data-left-label]').textContent = n > 0 ? `of ${max} ${max === 1 ? 'vote' : 'votes'} left` : 'votes left: take one back to move it'
        m.querySelectorAll('[data-token]').forEach((t, i) => t.classList.toggle('used', i >= n))
        m.classList.toggle('empty', n <= 0)
        m.classList.remove('bump')
        void m.offsetWidth // restart the pulse
        m.classList.add('bump')
      })
    }
    const paintAll = () => {
      controls().forEach(paint)
      meter()
    }

    const load = async () => {
      mine = new Set()
      if (signedIn()) {
        const me = await pb.collection('users').getOne(pb.authStore.record.id, { fields: 'id,deep_dives', requestKey: 'my-dives' })
        mine = new Set(me.deep_dives || [])
        say(mine.size ? tally() : `You have ${max} votes. Tap 👍 to vote, tap again to take it back.`)
      }
      paintAll()
    }

    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-dives] [data-vote]')
      if (!el || !signedIn()) return // signed out: follow the link to register
      e.preventDefault()
      const id = el.dataset.vote
      const on = !mine.has(id)
      if (on && left() <= 0) {
        say(`That's all ${max} of your votes. Take one back first to vote for this one.`)
        el.classList.remove('nope')
        void el.offsetWidth // restart the shake
        el.classList.add('nope')
        return
      }
      // The same topic can be on the page more than once; move every copy of its count.
      const bump = (add) => {
        add ? mine.add(id) : mine.delete(id)
        controls()
          .filter((c) => c.dataset.vote === id)
          .forEach((c) => (c.dataset.votes = Math.max(0, (Number(c.dataset.votes) || 0) + (add ? 1 : -1))))
        paintAll() // using or freeing the last vote dims or undims the rest
      }
      bump(on)
      const deep_dives = [...mine]
      say('Saving…')
      // One save at a time, each with the whole current set, so quick taps land in order.
      saving = saving.then(async () => {
        try {
          await pb.collection('users').update(pb.authStore.record.id, { deep_dives }, { requestKey: null })
          say((on ? 'Vote saved. ' : 'Vote taken back. ') + tally())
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
