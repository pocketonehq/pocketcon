/// <reference path="../pb_data/types.d.ts" />

// A talk set to the After Party (status after_party) shows in the After Party topics with the speaker's name on it.
// One that isn't for a topic yet (talk_proposals.topic empty) becomes a topic here, from its title and the first
// sentence of its abstract, whichever way the status was set: /review, the admin or the MCP tool.

const afterPartyTopic = (e) => {
  const r = e.record
  if (r.getString('status') === 'after_party' && !r.getString('topic')) {
    const t = new Record(e.app.findCollectionByNameOrId('deep_dive_topics'))
    t.set('title', r.getString('title').slice(0, 100))
    t.set('blurb', r.getString('abstract').split(/(?<=[.!?])\s/)[0].slice(0, 200))
    t.set('user', r.getString('user'))
    e.app.save(t)
    r.set('topic', t.id)
  }
  e.next()
}
onRecordCreate(afterPartyTopic, 'talk_proposals')
onRecordUpdate(afterPartyTopic, 'talk_proposals')
