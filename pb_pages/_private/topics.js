// After Party topics, for the pages. A topic is a talk proposal (talk_proposals) that isn't accepted or declined:
// anyone signed in can suggest one, and its creator can tick "I want to present this". Attendees vote with
// users.deep_dives (maxVotes each) and say they have something to show with users.dive_shows. The deep dives run in
// vote order at the After Party, the last agenda item, with Ben moderating.
//
// Accepted proposals are on the agenda instead (talks.js). A presenter's name shows here once organizers put the
// proposal in the After Party (status after_party).
//
// Reads with the app: proposals and the tally view are owner- or organizer-only in the API, but the titles, counts
// and screened presenters are public on the page. Nothing else from a proposal is.

// Votes each attendee gets. users.deep_dives enforces the same number (maxSelect,
// pb_migrations/1794701300_after_party_topics.js).
const maxVotes = 3

function tally(app) {
  const out = {}
  try {
    app.findAllRecords('deep_dive_tally').forEach((r) => (out[r.id] = { votes: r.getInt('votes'), shows: r.getInt('shows') }))
  } catch (_) {}
  return out
}

// The After Party topics with their counts, most votes first (ties: oldest first).
function ranked(app) {
  const counts = tally(app)
  return app
    .findRecordsByFilter('talk_proposals', 'status != "accepted" && status != "declined"', 'created', 0, 0)
    .map((t, i) => {
      const c = counts[t.id] || { votes: 0, shows: 0 }
      return {
        id: t.id,
        title: t.getString('title'),
        blurb: t.getString('blurb'),
        votes: c.votes,
        shows: c.shows,
        presenter: t.getBool('present') && t.getString('status') === 'after_party' ? t.getString('name') : '',
        i,
      }
    })
    .sort((a, b) => b.votes - a.votes || a.i - b.i)
}

module.exports = { maxVotes, ranked }
