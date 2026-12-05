/// <reference path="../pb_data/types.d.ts" />

// A talk proposal is an After Party topic; with present set, its creator wants to present it and it needs the talk
// fields too. Checked here because they're optional on a plain topic (pb_migrations/1794701300_after_party_topics.js).
// Applies however it's saved: the forms, /review, the admin or the MCP tools.

onRecordValidate((e) => {
  const r = e.record
  if (r.getBool('present')) {
    const missing = [
      ['name', 'your name'],
      ['email', 'a contact email'],
      ['format', 'the format'],
      ['abstract', "what it's about"],
    ].filter(([f]) => !r.getString(f).trim())
    if (missing.length) {
      const l = missing.map(([, label]) => label)
      throw new BadRequestError(`To present it, add ${l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]}.`)
    }
  }
  e.next()
}, 'talk_proposals')
