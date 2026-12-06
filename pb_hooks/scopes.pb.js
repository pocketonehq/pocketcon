/// <reference path="../pb_data/types.d.ts" />

// PocketCon's token scopes (PocketOne ext/api-tokens). An agent connecting to /mcp can be limited to some of them on
// the consent page, and so can an API token: each scope opens some paths for some methods. The collections' API rules
// and the routes' own checks still decide what each account sees and changes. Skipped where the server has no tokens.

if (typeof $apiTokens !== 'undefined') {
  const recs = (c) => [`/api/collections/${c}/records`]

  $apiTokens.registerScope({ name: 'pocketcon:talks_read', description: 'See talk proposals', paths: recs('talk_proposals'), methods: ['GET'] })
  $apiTokens.registerScope({
    name: 'pocketcon:talks_write',
    description: 'Propose talks, suggest topics and edit them (the team: accept and order them)',
    paths: recs('talk_proposals'),
    methods: ['POST', 'PATCH'],
  })
  $apiTokens.registerScope({ name: 'pocketcon:topics_read', description: 'See the After Party topics and your votes', paths: ['/api/pocketcon/topics'], methods: ['GET'] })
  $apiTokens.registerScope({
    name: 'pocketcon:topics_vote',
    description: "Vote for After Party topics and say you've got something to show",
    paths: ['/api/pocketcon/topics/'],
    methods: ['POST', 'DELETE'],
  })
  $apiTokens.registerScope({ name: 'pocketcon:profile', description: 'See and edit your speaker profile', paths: recs('users'), methods: ['GET', 'PATCH'] })
  $apiTokens.registerScope({ name: 'pocketcon:sponsors_read', description: 'See sponsorship inquiries', paths: recs('sponsor_inquiries'), methods: ['GET'] })
  $apiTokens.registerScope({
    name: 'pocketcon:sponsors_write',
    description: 'Send a sponsorship inquiry (the team: change them)',
    paths: recs('sponsor_inquiries'),
    methods: ['POST', 'PATCH'],
  })
  $apiTokens.registerScope({ name: 'pocketcon:offers_read', description: 'See attendee offers', paths: recs('offers'), methods: ['GET'] })
  $apiTokens.registerScope({
    name: 'pocketcon:offers_write',
    description: 'Add, change and remove attendee offers (sponsors: your deal; the team: house offers)',
    paths: recs('offers'),
    methods: ['POST', 'PATCH', 'DELETE'],
  })
}
