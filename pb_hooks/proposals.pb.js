/// <reference path="../pb_data/types.d.ts" />

// A talk proposal is an After Party topic; with present set, its creator wants to present it. The form asks only for a
// title and one line, so a presenter's name and contact email come from their account when the proposal has none:
// /review, the agenda and the speaker emails read them from the proposal. Their intro, bio and links stay on their
// profile (users.headline, bio, links; pb_pages/_private/talks.js reads them). Applies however it's saved: the forms,
// /review, the admin or the MCP tools.

const fillSpeaker = (e) => {
  const r = e.record
  if (r.getBool('present') && r.getString('user') && (!r.getString('name') || !r.getString('email'))) {
    const u = e.app.findRecordById('users', r.getString('user'))
    if (!r.getString('email')) r.set('email', u.email())
    if (!r.getString('name')) r.set('name', u.getString('name') || u.email().split('@')[0])
  }
  e.next()
}
onRecordCreate(fillSpeaker, 'talk_proposals')
onRecordUpdate(fillSpeaker, 'talk_proposals')
