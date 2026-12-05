// Talks we'd love to see. Anyone can claim one by proposing it at /speak: it goes on the main program if there's room,
// or into the After Party (the last agenda item), where the deep dives run in vote order. Ben hosts the unclaimed ones.
// Attendees vote on them (the users.deep_dives field; organizers read the tally in the deep_dive_tally view).
// Changing an id needs a migration: the ids are the values of users.deep_dives.

// Votes each attendee gets. users.deep_dives enforces the same number (maxSelect, pb_migrations/1794701100_deep_dive_vote_cap.js).
const maxVotes = 3

const ideas = [
    { id: 'mcp', title: 'Give your app an /mcp endpoint', blurb: 'Agents call your API as your users, with your rules.' },
    { id: 'agent', title: 'Agents inside your app', blurb: 'A built-in model on the CPU, or any API: answers locked to a JSON schema.' },
    { id: 'hooks', title: 'Modern hooks', blurb: 'async/await, import and TypeScript in pb_hooks.' },
    { id: 'pages', title: 'PocketPages in TSX and TypeScript', blurb: 'Server-rendered pages next to your data, where everything can await.' },
    { id: 'pitr', title: 'Point-in-time restore', blurb: 'Roll a database back to any moment with Litestream.' },
    { id: 'multi', title: 'Hundreds of apps on one box', blurb: 'Isolates and multi-instance hosting.' },
    { id: 'desktop', title: 'Desktop apps from a PocketBase app', blurb: 'One app folder, native builds for every platform.' },
    { id: 'extensions', title: 'Write an extension', blurb: 'Contracts, and sharing what you build.' },
]

// Vote counts by topic id, read with the app (the deep_dive_tally view is organizer-only in the API; the totals
// themselves are public, shown as the 👍 count on every topic).
function counts(app) {
  const out = {}
  try {
    app.findAllRecords('deep_dive_tally').forEach((r) => (out[r.getString('id')] = r.getInt('votes')))
  } catch (_) {}
  return out
}

// The topics with their counts, most wanted first (ties keep the list's order).
function ranked(app) {
  const c = counts(app)
  return ideas
    .map((idea, i) => ({ ...idea, votes: c[idea.id] || 0, i }))
    .sort((a, b) => b.votes - a.votes || a.i - b.i)
}

module.exports = { ideas, maxVotes, counts, ranked }
