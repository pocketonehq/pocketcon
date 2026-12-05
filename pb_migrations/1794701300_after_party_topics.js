/// <reference path="../pb_data/types.d.ts" />

// After Party topics are talk proposals. One record, one form: anyone signed in suggests a topic (a title and one line);
// ticking "I want to present this" adds the talk fields and puts it up for the main program.
//
// - talk_proposals.present: the person who created it wants to present it. Only they can be its presenter. Organizers
//   screen it like any talk: accepted puts it on the main program; after_party keeps it in the After Party with their
//   name on it. Every proposal from before this was a talk, so it gets present = true.
// - talk_proposals.blurb: the one line shown under the title in the After Party list.
// - Every proposal that isn't accepted or declined is on the After Party list. Accepted ones are on the agenda, with no
//   votes or 🙋 there; declined ones are off the list (organizers decline duplicates and spam too).
// - users.deep_dives: the attendee's votes, still 3 at most, now a relation to talk_proposals instead of a select of
//   fixed ids. Today's votes carry over. The field keeps its name, so filters such as `deep_dives:length = 0` keep
//   working.
// - users.dive_shows: "I've got something to show" on a topic. Not screened, no commitment: it tells the moderator
//   who to call on.
// - users.headline, users.bio, users.links: the speaker profile, edited on the dashboard. The topic form asks only for a
//   title and one line; a presenter's agenda page reads their intro, bio and links from here (a proposal's own fields,
//   from before, win when set).
// - deep_dive_tally: votes and shows per proposal, for organizers (the pages read it with the app).
// The topics that were fixed in the old select are the first rows (no user: the PocketCon team's).

const MAX_VOTES = 3

const SEED = [
  ['mcp', 'Give your app an /mcp endpoint', 'Agents call your API as your users, with your rules.'],
  ['agent', 'Agents inside your app', 'A built-in model on the CPU, or any API: answers locked to a JSON schema.'],
  ['hooks', 'Modern hooks', 'async/await, import and TypeScript in pb_hooks.'],
  ['pages', 'PocketPages in TSX and TypeScript', 'Server-rendered pages next to your data, where everything can await.'],
  ['pitr', 'Point-in-time restore', 'Roll a database back to any moment with Litestream.'],
  ['multi', 'Hundreds of apps on one box', 'Isolates and multi-instance hosting.'],
  ['desktop', 'Desktop apps from a PocketBase app', 'One app folder, native builds for every platform.'],
  ['extensions', 'Write an extension', 'Contracts, and sharing what you build.'],
]

const ORG = '@request.auth.organizer = true'
const STATUSES = ['reviewing', 'accepted', 'after_party', 'waitlisted', 'declined']
// Required before this migration; now the form asks only for a title and one line (pb_hooks/proposals.pb.js fills in a
// presenter's name and email from their account).
const TALK_ONLY = ['name', 'email', 'format', 'abstract']
// The seeded topics have no user, and a guest's @request.auth.id is "" too: owner rules must check it's a real one.
const OWNER = 'user = @request.auth.id'
const REAL_OWNER = '@request.auth.id != "" && user = @request.auth.id'
const OWNER_RULES = ['listRule', 'viewRule', 'updateRule']

// CAST makes PocketBase type the counts as numbers (a bare subquery comes out as json).
const TALLY_QUERY = `SELECT t.id AS id,
  CAST((SELECT COUNT(*) FROM users u, json_each(CASE WHEN json_valid(u.deep_dives) THEN u.deep_dives ELSE '[]' END) j WHERE j.value = t.id) AS INTEGER) AS votes,
  CAST((SELECT COUNT(*) FROM users u, json_each(CASE WHEN json_valid(u.dive_shows) THEN u.dive_shows ELSE '[]' END) j WHERE j.value = t.id) AS INTEGER) AS shows
FROM talk_proposals t`
const OLD_TALLY_QUERY =
  "SELECT j.value AS id, COUNT(*) AS votes FROM users u, json_each(CASE WHEN json_valid(u.deep_dives) THEN u.deep_dives ELSE '[]' END) j GROUP BY j.value"

migrate(
  (app) => {
    // Today's votes, by user, before the select field goes away.
    const before = app
      .findRecordsByFilter('users', 'deep_dives:length > 0', '', 0, 0)
      .map((u) => [u.id, u.getStringSlice('deep_dives')])

    const proposals = app.findCollectionByNameOrId('talk_proposals')
    proposals.fields.add(new BoolField({ name: 'present' }))
    proposals.fields.add(new TextField({ name: 'blurb', max: 200 }))
    for (const name of [...TALK_ONLY, 'user']) proposals.fields.getByName(name).required = false
    proposals.fields.getByName('status').values = STATUSES
    for (const r of OWNER_RULES) proposals[r] = String(proposals[r]).replace(OWNER, REAL_OWNER)
    app.save(proposals)
    app.db().newQuery('UPDATE talk_proposals SET present = TRUE').execute()

    const idOf = {}
    SEED.forEach(([slug, title, blurb]) => {
      const r = new Record(proposals)
      r.set('title', title)
      r.set('blurb', blurb)
      app.save(r)
      idOf[slug] = r.id
    })

    // The old view reads the select column, so it goes before the column does.
    app.delete(app.findCollectionByNameOrId('deep_dive_tally'))
    const users = app.findCollectionByNameOrId('users')
    users.fields.removeByName('deep_dives')
    app.save(users)
    users.fields.add(
      new RelationField({ name: 'deep_dives', collectionId: proposals.id, maxSelect: MAX_VOTES, cascadeDelete: false })
    )
    users.fields.add(new RelationField({ name: 'dive_shows', collectionId: proposals.id, maxSelect: 100, cascadeDelete: false }))
    users.fields.add(new TextField({ name: 'headline', max: 120 }))
    users.fields.add(new TextField({ name: 'bio', max: 1000 }))
    users.fields.add(new TextField({ name: 'links', max: 500 }))
    app.save(users)

    before.forEach(([id, slugs]) => {
      const u = app.findRecordById('users', id)
      u.set('deep_dives', slugs.map((s) => idOf[s]).filter(Boolean).slice(0, MAX_VOTES))
      app.saveNoValidate(u)
    })

    app.save(new Collection({ type: 'view', name: 'deep_dive_tally', listRule: ORG, viewRule: ORG, viewQuery: TALLY_QUERY }))
  },
  (app) => {
    // Back to the fixed select: votes for the seeded topics carry back by title; every other topic that isn't a talk
    // is dropped.
    const slugOf = {}
    app.findRecordsByFilter('talk_proposals', 'present = false', '', 0, 0).forEach((t) => {
      const seed = SEED.find(([, title]) => title === t.getString('title'))
      if (seed) slugOf[t.id] = seed[0]
    })
    const before = app
      .findRecordsByFilter('users', 'deep_dives:length > 0', '', 0, 0)
      .map((u) => [u.id, u.getStringSlice('deep_dives')])

    app.delete(app.findCollectionByNameOrId('deep_dive_tally'))
    const users = app.findCollectionByNameOrId('users')
    users.fields.removeByName('deep_dives')
    users.fields.removeByName('dive_shows')
    for (const name of ['headline', 'bio', 'links']) users.fields.removeByName(name)
    app.save(users)
    users.fields.add(new SelectField({ name: 'deep_dives', maxSelect: MAX_VOTES, values: SEED.map(([slug]) => slug) }))
    app.save(users)
    before.forEach(([id, ids]) => {
      const u = app.findRecordById('users', id)
      u.set('deep_dives', ids.map((i) => slugOf[i]).filter(Boolean))
      app.saveNoValidate(u)
    })

    app.findRecordsByFilter('talk_proposals', 'present = false', '', 0, 0).forEach((r) => app.delete(r))
    app.db().newQuery("UPDATE talk_proposals SET status = '' WHERE status = 'after_party'").execute()
    const proposals = app.findCollectionByNameOrId('talk_proposals')
    proposals.fields.removeByName('present')
    proposals.fields.removeByName('blurb')
    for (const name of [...TALK_ONLY, 'user']) proposals.fields.getByName(name).required = true
    proposals.fields.getByName('status').values = STATUSES.filter((s) => s !== 'after_party')
    for (const r of OWNER_RULES) proposals[r] = String(proposals[r]).replace(REAL_OWNER, OWNER)
    app.save(proposals)

    app.save(
      new Collection({ type: 'view', name: 'deep_dive_tally', listRule: ORG, viewRule: ORG, viewQuery: OLD_TALLY_QUERY })
    )
  }
)
