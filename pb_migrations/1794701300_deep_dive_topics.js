/// <reference path="../pb_data/types.d.ts" />

// After Party topics become records, so attendees can suggest them.
//
// - deep_dive_topics: a title and one line. Any signed-in attendee can suggest one (it shows right away); organizers
//   can hide one (a duplicate, spam) and add or edit any. The topics that were fixed in pb_pages/_private/ideas.js are
//   the first rows.
// - users.deep_dives: still the attendee's votes, still 3 at most, now a relation to deep_dive_topics instead of a
//   select of fixed ids. Today's votes carry over. The field keeps its name, so filters such as
//   `deep_dives:length = 0` keep working.
// - users.dive_shows: the topics where the attendee has something to show when the topic comes up. Not screened, no
//   commitment: it tells the moderator who to call on.
// - talk_proposals.topic: the topic a proposal volunteers to present (set from /speak?topic=ID). Organizers screen it
//   like any proposal; the new status after_party puts it in the After Party (vote order) instead of the agenda.
// - deep_dive_tally: votes and shows per topic, for organizers (the pages read it with the app).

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

// CAST makes PocketBase type the counts as numbers (a bare subquery comes out as json).
const TALLY_QUERY = `SELECT t.id AS id,
  CAST((SELECT COUNT(*) FROM users u, json_each(CASE WHEN json_valid(u.deep_dives) THEN u.deep_dives ELSE '[]' END) j WHERE j.value = t.id) AS INTEGER) AS votes,
  CAST((SELECT COUNT(*) FROM users u, json_each(CASE WHEN json_valid(u.dive_shows) THEN u.dive_shows ELSE '[]' END) j WHERE j.value = t.id) AS INTEGER) AS shows
FROM deep_dive_topics t`

migrate(
  (app) => {
    // Today's votes, by user, before the select field goes away.
    const before = app
      .findRecordsByFilter('users', 'deep_dives:length > 0', '', 0, 0)
      .map((u) => [u.id, u.getStringSlice('deep_dives')])

    const users = app.findCollectionByNameOrId('users')
    const topics = new Collection({
      type: 'base',
      name: 'deep_dive_topics',
      listRule: `hidden = false || ${ORG}`,
      viewRule: `hidden = false || ${ORG}`,
      createRule: `@request.auth.id != "" && ((@request.body.user = @request.auth.id && @request.body.hidden:isset = false) || ${ORG})`,
      updateRule: ORG,
      deleteRule: ORG,
      fields: [
        { type: 'text', name: 'title', required: true, min: 3, max: 100 },
        { type: 'text', name: 'blurb', max: 200 },
        { type: 'relation', name: 'user', collectionId: users.id, maxSelect: 1, cascadeDelete: false },
        { type: 'bool', name: 'hidden' },
        { type: 'autodate', name: 'created', onCreate: true },
        { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
      ],
    })
    app.save(topics)

    const idOf = {}
    SEED.forEach(([slug, title, blurb]) => {
      const r = new Record(topics)
      r.set('title', title)
      r.set('blurb', blurb)
      app.save(r)
      idOf[slug] = r.id
    })

    // The old view reads the select column, so it goes before the column does.
    app.delete(app.findCollectionByNameOrId('deep_dive_tally'))
    users.fields.removeByName('deep_dives')
    app.save(users)
    users.fields.add(
      new RelationField({ name: 'deep_dives', collectionId: topics.id, maxSelect: MAX_VOTES, cascadeDelete: false })
    )
    users.fields.add(new RelationField({ name: 'dive_shows', collectionId: topics.id, maxSelect: 100, cascadeDelete: false }))
    app.save(users)

    before.forEach(([id, slugs]) => {
      const u = app.findRecordById('users', id)
      u.set('deep_dives', slugs.map((s) => idOf[s]).filter(Boolean).slice(0, MAX_VOTES))
      app.saveNoValidate(u)
    })

    const proposals = app.findCollectionByNameOrId('talk_proposals')
    proposals.fields.add(new RelationField({ name: 'topic', collectionId: topics.id, maxSelect: 1, cascadeDelete: false }))
    proposals.fields.getByName('status').values = STATUSES
    app.save(proposals)

    app.save(
      new Collection({ type: 'view', name: 'deep_dive_tally', listRule: ORG, viewRule: ORG, viewQuery: TALLY_QUERY })
    )
  },
  (app) => {
    // Back to the fixed select: votes for the seeded topics carry back by title; suggested topics are dropped.
    const topics = app.findCollectionByNameOrId('deep_dive_topics')
    const slugOf = {}
    app.findAllRecords(topics).forEach((t) => {
      const seed = SEED.find(([, title]) => title === t.getString('title'))
      if (seed) slugOf[t.id] = seed[0]
    })
    const before = app
      .findRecordsByFilter('users', 'deep_dives:length > 0', '', 0, 0)
      .map((u) => [u.id, u.getStringSlice('deep_dives')])

    app.delete(app.findCollectionByNameOrId('deep_dive_tally'))
    const proposals = app.findCollectionByNameOrId('talk_proposals')
    proposals.fields.removeByName('topic')
    proposals.fields.getByName('status').values = STATUSES.filter((s) => s !== 'after_party')
    app.save(proposals)

    const users = app.findCollectionByNameOrId('users')
    users.fields.removeByName('deep_dives')
    users.fields.removeByName('dive_shows')
    app.save(users)
    const slugs = SEED.map(([slug]) => slug)
    users.fields.add(new SelectField({ name: 'deep_dives', maxSelect: MAX_VOTES, values: slugs }))
    app.save(users)
    before.forEach(([id, ids]) => {
      const u = app.findRecordById('users', id)
      u.set('deep_dives', ids.map((i) => slugOf[i]).filter(Boolean))
      app.saveNoValidate(u)
    })

    app.delete(topics)
    app.save(
      new Collection({
        type: 'view',
        name: 'deep_dive_tally',
        listRule: ORG,
        viewRule: ORG,
        viewQuery:
          "SELECT j.value AS id, COUNT(*) AS votes FROM users u, json_each(CASE WHEN json_valid(u.deep_dives) THEN u.deep_dives ELSE '[]' END) j GROUP BY j.value",
      })
    )
  }
)
