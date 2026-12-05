/// <reference path="../pb_data/types.d.ts" />

// Deep dive votes are scarce: each attendee gets 3 (users.deep_dives, maxSelect 3), so the tally says what people
// want most rather than how many people voted. Keep the number in step with maxVotes in pb_pages/_private/topics.js.
//
// Anyone who already voted for more than 3 keeps their first 3. Without the trim, every later save of their record
// (taking back a vote included) would fail the new limit.

const MAX = 3

migrate(
  (app) => {
    app.findRecordsByFilter('users', `deep_dives:length > ${MAX}`, '', 0, 0).forEach((u) => {
      u.set('deep_dives', u.getStringSlice('deep_dives').slice(0, MAX))
      app.saveNoValidate(u)
    })
    const users = app.findCollectionByNameOrId('users')
    users.fields.getByName('deep_dives').maxSelect = MAX
    app.save(users)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    const field = users.fields.getByName('deep_dives')
    field.maxSelect = field.values.length
    app.save(users)
  }
)
