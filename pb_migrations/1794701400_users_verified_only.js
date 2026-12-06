/// <reference path="../pb_data/types.d.ts" />

// Sign-in is Google or GitHub only, and every account that signs in is verified. The site has no outgoing email
// provider, so it can't verify an email address itself; Google and GitHub only hand over addresses they've verified,
// and PocketBase marks those accounts verified.
//
// - passwordAuth off: no email and password sign-in, on the pages or the API.
// - authRule `verified = true`: PocketBase checks it every time it issues a token (OAuth2 and authRefresh), so a
//   browser still holding a token from an old unverified email sign-up is signed out on its next page load
//   (pb_pages/assets/app.js refreshes it). A provider sign-in with the same email takes over that account, votes
//   and all, and verifies it.
// - createRule: new accounts only through a provider sign-in (`@request.context = "oauth2"`), so the records API
//   can't create accounts that could never sign in. Superusers still can, in the admin.
//
// Not touched: data. A token issued before this keeps working on the API until it expires (the users collection's
// auth token duration), but can't be refreshed; topic votes refuse it (pb_hooks/topics.pb.js).

const OAUTH_ONLY = '@request.context = "oauth2"'

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.passwordAuth.enabled = false
    users.authRule = 'verified = true'
    const c = users.createRule
    if (c !== null && c !== undefined) users.createRule = String(c).trim() === '' ? OAUTH_ONLY : `(${c}) && ${OAUTH_ONLY}`
    app.save(users)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.passwordAuth.enabled = true
    users.authRule = ''
    const c = users.createRule
    if (c === OAUTH_ONLY) users.createRule = ''
    else if (c && c.endsWith(` && ${OAUTH_ONLY}`)) users.createRule = c.slice(1, -(` && ${OAUTH_ONLY}`.length + 1))
    app.save(users)
  }
)
