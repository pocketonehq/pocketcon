// After Party topics: the "👍 N" votes, "🙋 N" shows and the suggest form from _private/dive-votes.ejs.
// The page renders every count on the server, and each control is a link to register. For a signed-in attendee this
// turns them into toggles on their users record, moving the count by one right away:
// - 👍 users.deep_dives: data-max votes (3). Once they're spent the other topics dim, and tapping one says to take a
//   vote back first instead of saving.
// - 🙋 users.dive_shows: "I've got something to show" on that topic. No limit.
// Only topics on the page count: a vote or show on a topic that's gone (hidden by an organizer, moved to the agenda) is
// dropped the next time the attendee saves, so it never uses up a vote.
;(() => {
  const start = () => {
    const { pb, message, run } = PocketCon
    const lists = [...document.querySelectorAll('[data-dives]')]
    if (!lists.length) return
    const on = (sel) => lists.flatMap((l) => [...l.querySelectorAll(sel)])
    const say = (text) => document.querySelectorAll('[data-dive-status]').forEach((s) => (s.textContent = text))
    const signedIn = () => pb.authStore.isValid && pb.authStore.record?.collectionName === 'users'
    const onPage = new Set(on('[data-vote]').map((el) => el.dataset.vote))
    const max = Number(lists[0].dataset.max) || 3
    let votes = new Set()
    let shows = new Set()
    const left = () => max - votes.size
    // The banner shows the count, so the status line only says what a tap does next.
    const tally = () =>
      left() > 0 ? 'Tap a 👍 again to take it back.' : 'Tap one of yours to take it back and vote for another.'
    const titleOf = (el) => el.closest('[data-dive]')?.querySelector('b')?.textContent || ''
    const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

    const paintVote = (el) => {
      const mine = signedIn() && votes.has(el.dataset.vote)
      const n = Number(el.dataset.votes) || 0
      const title = titleOf(el)
      el.querySelector('[data-count]').textContent = n
      const spent = signedIn() && !mine && left() <= 0
      el.classList.toggle('on', mine)
      el.classList.toggle('spent', spent)
      if (signedIn()) {
        el.setAttribute('role', 'button')
        el.setAttribute('aria-pressed', mine ? 'true' : 'false')
        el.title = mine ? 'You voted. Tap to take it back.' : spent ? `You've used all ${max} votes` : 'Vote for this one'
        if (spent) el.setAttribute('aria-disabled', 'true')
        else el.removeAttribute('aria-disabled')
        el.setAttribute('aria-label', `${count(n, 'vote', 'votes')}. ${mine ? 'Remove your vote for' : 'Vote for'} ${title}`)
      } else {
        for (const a of ['role', 'aria-pressed', 'aria-disabled']) el.removeAttribute(a)
        el.title = 'Register to vote'
        el.setAttribute('aria-label', `${count(n, 'vote', 'votes')}. Register to vote for ${title}`)
      }
    }
    const paintShow = (el) => {
      const mine = signedIn() && shows.has(el.dataset.showTopic)
      const n = Number(el.dataset.shows) || 0
      const c = el.querySelector('[data-count]')
      c.textContent = n
      c.hidden = n === 0
      el.querySelector('[data-show-label]').textContent = mine ? "You've got something to show" : "I've got something to show"
      el.classList.toggle('on', mine)
      if (signedIn()) {
        el.setAttribute('role', 'button')
        el.setAttribute('aria-pressed', mine ? 'true' : 'false')
        el.title = mine ? 'Tap to take it back' : 'Tell the moderator you have something to show when this one comes up'
      } else {
        el.removeAttribute('role')
        el.removeAttribute('aria-pressed')
        el.title = 'Register to say you have something to show'
      }
      el.setAttribute('aria-label', `${count(n, 'person has', 'people have')} something to show for ${titleOf(el)}`)
    }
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
      on('[data-vote]').forEach(paintVote)
      on('[data-show-topic]').forEach(paintShow)
      meter()
    }

    const load = async () => {
      votes = new Set()
      shows = new Set()
      if (signedIn()) {
        const me = await pb.collection('users').getOne(pb.authStore.record.id, { fields: 'id,deep_dives,dive_shows', requestKey: 'my-dives' })
        votes = new Set((me.deep_dives || []).filter((id) => onPage.has(id)))
        shows = new Set((me.dive_shows || []).filter((id) => onPage.has(id)))
        say(votes.size ? tally() : `You have ${max} votes. Tap 👍 to vote, tap again to take it back.`)
      }
      paintAll()
    }

    // One save at a time, each with the whole current set, so quick taps land in order.
    let saving = Promise.resolve()
    const save = (data, done, undo) => {
      saving = saving.then(async () => {
        try {
          await pb.collection('users').update(pb.authStore.record.id, data(), { requestKey: null })
          done()
        } catch (err) {
          undo()
          say(message(err))
        }
      })
    }
    // The same topic can be on the page more than once; move every copy of its count.
    const move = (sel, attr, id, add) =>
      on(sel)
        .filter((c) => c.dataset[sel === '[data-vote]' ? 'vote' : 'showTopic'] === id)
        .forEach((c) => (c.dataset[attr] = Math.max(0, (Number(c.dataset[attr]) || 0) + (add ? 1 : -1))))

    document.addEventListener('click', (e) => {
      const vote = e.target.closest('[data-dives] [data-vote]')
      const show = e.target.closest('[data-dives] [data-show-topic]')
      if ((!vote && !show) || !signedIn()) return // signed out: follow the link to register
      e.preventDefault()

      if (show) {
        const id = show.dataset.showTopic
        const add = !shows.has(id)
        const flip = (a) => {
          a ? shows.add(id) : shows.delete(id)
          move('[data-show-topic]', 'shows', id, a)
          paintAll()
        }
        flip(add)
        save(() => ({ dive_shows: [...shows] }), () => say(add ? "Noted: Ben will know to ask you when this one comes up." : 'Taken back.'), () => flip(!add))
        return
      }

      const id = vote.dataset.vote
      const add = !votes.has(id)
      if (add && left() <= 0) {
        say(`That's all ${max} of your votes. Take one back first to vote for this one.`)
        vote.classList.remove('nope')
        void vote.offsetWidth // restart the shake
        vote.classList.add('nope')
        return
      }
      const flip = (a) => {
        a ? votes.add(id) : votes.delete(id)
        move('[data-vote]', 'votes', id, a)
        paintAll() // using or freeing the last vote dims or undims the rest
      }
      flip(add)
      say('Saving…')
      save(() => ({ deep_dives: [...votes] }), () => say((add ? 'Vote saved. ' : 'Vote taken back. ') + tally()), () => flip(!add))
    })

    // Suggest a topic: it's live right away, so reload onto it in the list, with its controls.
    document.querySelectorAll('[data-suggest]').forEach((form) =>
      form.addEventListener('submit', (e) => {
        e.preventDefault()
        const { title, blurb } = Object.fromEntries(new FormData(form))
        run(form, async () => {
          const t = await pb.collection('deep_dive_topics').create({ title: title.trim(), blurb: blurb.trim(), user: pb.authStore.record.id })
          location.hash = `topic-${t.id}`
          location.reload()
        })
      })
    )

    // Saving a vote updates the attendee's own record, which the SDK reports as an auth change too: reload only when
    // who's signed in actually changes, so the status line keeps what the save said.
    let who = (signedIn() && pb.authStore.record?.id) || ''
    pb.authStore.onChange(() => {
      const now = (signedIn() && pb.authStore.record?.id) || ''
      if (now === who) return
      who = now
      load().catch((err) => say(message(err)))
    })
    load().catch((err) => say(message(err)))
  }
  if (window.PocketCon?.ready) start()
  else document.addEventListener('pocketcon:ready', start)
})()
