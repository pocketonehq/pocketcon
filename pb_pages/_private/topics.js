// After Party topics (deep_dive_topics), for the pages. Anyone signed in can suggest one; attendees vote with
// users.deep_dives (maxVotes each) and say they have something to show with users.dive_shows. The deep dives run in
// vote order at the After Party, the last agenda item, with Ben moderating.
//
// A topic someone volunteers to present (talk_proposals.topic) is screened like any talk: accepted, it leaves this list
// for the agenda; status after_party keeps it here with the presenter's name on it.
//
// Reads with the app: the tally view and proposals are organizer- or owner-only in the API, but the counts and
// screened presenters are public on the page.

// Votes each attendee gets. users.deep_dives enforces the same number (maxSelect, pb_migrations/1794701300_deep_dive_topics.js).
const maxVotes = 3

function tally(app) {
  const out = {}
  try {
    app.findAllRecords('deep_dive_tally').forEach((r) => (out[r.id] = { votes: r.getInt('votes'), shows: r.getInt('shows') }))
  } catch (_) {}
  return out
}

// Visible topics with their counts and screened presenters, most votes first (ties: oldest first).
function ranked(app) {
  const counts = tally(app)
  const presenters = {}
  const onAgenda = {}
  app
    .findRecordsByFilter('talk_proposals', 'topic != "" && (status = "accepted" || status = "after_party")', 'created', 0, 0)
    .forEach((p) => {
      const t = p.getString('topic')
      if (p.getString('status') === 'accepted') onAgenda[t] = true
      else (presenters[t] = presenters[t] || []).push(p.getString('name'))
    })
  return app
    .findRecordsByFilter('deep_dive_topics', 'hidden = false', 'created', 0, 0)
    .filter((t) => !onAgenda[t.id])
    .map((t, i) => {
      const c = counts[t.id] || { votes: 0, shows: 0 }
      return {
        id: t.id,
        title: t.getString('title'),
        blurb: t.getString('blurb'),
        votes: c.votes,
        shows: c.shows,
        presenters: presenters[t.id] || [],
        i,
      }
    })
    .sort((a, b) => b.votes - a.votes || a.i - b.i)
}

module.exports = { maxVotes, ranked }
