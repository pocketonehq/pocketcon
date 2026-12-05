/// <reference path="../pb_data/types.d.ts" />

// Sponsor deals: each sponsor's offer for attendees is an `offers` record with `sponsor` set (one per sponsor). The
// sponsor's own account enters and edits it (dashboard, API or MCP); superusers can too. The redemption link stays
// secret until the con starts, enforced by these API rules (so the records API, realtime, expand and the MCP tools
// all follow them):
// - before START: only the sponsor's own account (and superusers) can see a sponsor deal;
// - from START: every signed-in attendee (users) sees them.
// A sponsor deal is just its redemption url (plus an optional description and button text, cta); a sponsor that never
// enters one has no deal. `active` and `code` are for the house offers only. The pages lock every sponsor's tickler,
// with or without a deal behind it, until START.
// Offers without a sponsor (the house offers) keep their old rules: active ones for signed-in users, all of them and
// their editing for organizers. Organizers don't see or touch sponsor deals before START.
//
// START must match startsAt in pb_pages/_private/event.js. POCKETCON_STARTS_AT (e.g. "2020-01-01T00:00:00Z")
// overrides both, for testing on a fresh local database (it must be set when this migration runs and while serving);
// never set it in production.

const START = ($os.getenv('POCKETCON_STARTS_AT') || '2027-02-06T17:00:00Z').replace('T', ' ').replace(/(:\d\d)Z$/, '$1.000Z')

const rules = (start) => {
  const user = '@request.auth.collectionName = "users"'
  const owner = 'sponsor != "" && sponsor.user = @request.auth.id'
  const house = `sponsor = "" && (active = true && ${user} || @request.auth.organizer = true)`
  const live = `sponsor != "" && ${user} && @now >= "${start}"`
  // A body that keeps the deal on a sponsor this account owns.
  const ownsBodySponsor = '@request.body.sponsor.user = @request.auth.id'
  const read = `(${house}) || (${live}) || (${owner})`
  return {
    listRule: read,
    viewRule: read,
    createRule:
      `(${user} && @request.body.sponsor != "" && ${ownsBodySponsor}) || ` +
      `(@request.auth.organizer = true && (@request.body.sponsor:isset = false || @request.body.sponsor = ""))`,
    updateRule:
      `(${owner} && (@request.body.sponsor:isset = false || @request.body.sponsor = sponsor)) || ` +
      `(sponsor = "" && @request.auth.organizer = true && (@request.body.sponsor:isset = false || @request.body.sponsor = ""))`,
    deleteRule: `(${owner}) || (sponsor = "" && @request.auth.organizer = true)`,
  }
}

const OLD_RULES = {
  listRule: '(@request.auth.id != "" && active = true) || @request.auth.organizer = true',
  viewRule: '(@request.auth.id != "" && active = true) || @request.auth.organizer = true',
  createRule: '@request.auth.organizer = true',
  updateRule: '@request.auth.organizer = true',
  deleteRule: '@request.auth.organizer = true',
}

migrate(
  (app) => {
    const offers = app.findCollectionByNameOrId('offers')
    const sponsors = app.findCollectionByNameOrId('sponsors')
    offers.fields.add(new RelationField({ name: 'sponsor', collectionId: sponsors.id, maxSelect: 1, cascadeDelete: true }))
    offers.addIndex('idx_offers_one_per_sponsor', true, 'sponsor', "sponsor != ''")
    const r = rules(START)
    for (const k in r) offers[k] = r[k]
    app.save(offers)
  },
  (app) => {
    const offers = app.findCollectionByNameOrId('offers')
    app.findRecordsByFilter('offers', 'sponsor != ""', '', 0, 0).forEach((r) => app.delete(r))
    offers.removeIndex('idx_offers_one_per_sponsor')
    offers.fields.removeByName('sponsor')
    for (const k in OLD_RULES) offers[k] = OLD_RULES[k]
    app.save(offers)
  }
)
