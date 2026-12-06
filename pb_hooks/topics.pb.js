/// <reference path="../pb_data/types.d.ts" />

// After Party topics over the API, for agents (the pocketcon_*topic* MCP tools) and anything else that isn't the web
// page. The page (pb_pages/assets/votes.js) saves votes and 🙋 straight to the attendee's users record; these routes
// do the same with the page's rules, checked on the server:
//
//   GET    /api/pocketcon/topics              every topic on the list, most votes first, with the caller's own votes
//                                            and 🙋 (signed in) and who raised a hand (organizers)
//   POST   /api/pocketcon/topics/{id}/vote    vote (users.deep_dives, 3 each)        DELETE takes it back
//   POST   /api/pocketcon/topics/{id}/show    🙋 something to show (users.dive_shows)  DELETE takes it back
//
// Only topics on the list count (not accepted, not declined), as on the page: a vote or 🙋 on a topic that has left
// the list is dropped the next time the attendee saves. Handlers require their helpers (hooks run each handler on its
// own, without this file's top-level scope).

routerAdd('GET', '/api/pocketcon/topics', (e) => {
  const { ranked, maxVotes } = require(`${__hooks}/../pb_pages/_private/topics.js`)
  const me = e.auth && e.auth.collection().name === 'users' ? e.auth : null
  const topics = ranked(e.app)
  const onList = new Set(topics.map((t) => t.id))
  const votes = new Set(me ? me.getStringSlice('deep_dives').filter((id) => onList.has(id)) : [])
  const shows = new Set(me ? me.getStringSlice('dive_shows').filter((id) => onList.has(id)) : [])

  // Organizers see who raised a hand on each topic, as on /review.
  const hands = {}
  if (me && me.getBool('organizer')) {
    e.app.findRecordsByFilter('users', 'dive_shows:length > 0', '', 0, 0).forEach((u) => {
      const who = { name: u.getString('name') || u.email().split('@')[0], email: u.email() }
      u.getStringSlice('dive_shows').forEach((id) => (hands[id] = hands[id] || []).push(who))
    })
  }

  // Leave out what doesn't apply to the caller (JSON has no undefined; it would read as null).
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''))
  return e.json(200, clean({
    maxVotes,
    votesLeft: me ? maxVotes - votes.size : undefined,
    topics: topics.map((t) => clean({
      id: t.id,
      title: t.title,
      blurb: t.blurb,
      votes: t.votes,
      shows: t.shows,
      presenter: t.presenter,
      voted: me ? votes.has(t.id) : undefined,
      showing: me ? shows.has(t.id) : undefined,
      raisedHands: me && me.getBool('organizer') ? hands[t.id] || [] : undefined,
    })),
  }))
})

// One handler for all four toggles. It reads everything from the request, since a handler can't see this file's
// variables: the path's last part says vote or show, the method says add (POST) or take back (DELETE).
function toggle(e) {
  const { ranked, maxVotes } = require(`${__hooks}/../pb_pages/_private/topics.js`)
  const id = e.request.pathValue('id')
  const kind = e.request.url.path.endsWith('/vote') ? 'vote' : 'show'
  const add = e.request.method === 'POST'
  const field = kind === 'vote' ? 'deep_dives' : 'dive_shows'
  const onList = new Set(ranked(e.app).map((t) => t.id))
  const me = e.app.findRecordById('users', e.auth.id)
  // A token from before accounts had to verify (pb_migrations/1794701400_users_verified_only.js) can't vote.
  if (!me.verified()) throw new ForbiddenError('Verify your email first: check your inbox for the link.')
  const ids = me.getStringSlice(field).filter((x) => onList.has(x))

  if (add) {
    if (!onList.has(id)) throw new NotFoundError("That topic isn't on the After Party list.")
    if (!ids.includes(id)) {
      if (kind === 'vote' && ids.length >= maxVotes)
        throw new BadRequestError(`You've used all ${maxVotes} votes. Take one back first to vote for this one.`)
      ids.push(id)
    }
  } else {
    const i = ids.indexOf(id)
    if (i >= 0) ids.splice(i, 1)
  }
  me.set(field, ids)
  e.app.save(me)

  const votes = kind === 'vote' ? ids : me.getStringSlice('deep_dives').filter((x) => onList.has(x))
  const out = {
    topic: id,
    [kind === 'vote' ? 'voted' : 'showing']: add,
    votes: kind === 'vote' ? ids : undefined,
    shows: kind === 'show' ? ids : undefined,
    votesLeft: maxVotes - votes.length,
  }
  return e.json(200, Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)))
}

for (const method of ['POST', 'DELETE'])
  for (const kind of ['vote', 'show']) routerAdd(method, `/api/pocketcon/topics/{id}/${kind}`, toggle, $apis.requireAuth('users'))
