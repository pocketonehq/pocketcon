/// <reference path="../pb_data/types.d.ts" />

// Accounts must verify their email before they can sign in. PocketBase's auth rule (`verified = true`) is checked
// every time it issues a token: email and password, OAuth2, and authRefresh. So an unverified account can't sign in, and
// a browser still holding a token from before is signed out on its next page load (pb_pages/assets/app.js refreshes
// it). Google and GitHub sign-ins arrive verified (PocketBase trusts the provider's email).
//
// Registering sends the verification email (pb_hooks/verify.pb.js); /register and /signin show "check your email" with
// a resend button. The email's link goes to the site's own /verify page instead of the admin UI.
//
// Not touched: data. A token issued before this keeps working on the API until it expires (the users collection's
// auth token duration), but can't be refreshed.

const ADMIN_LINK = '/_/#/auth/confirm-verification/'
const SITE_LINK = '/verify?token='

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.authRule = 'verified = true'
    users.verificationTemplate.body = users.verificationTemplate.body.split(ADMIN_LINK).join(SITE_LINK)
    app.save(users)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.authRule = ''
    users.verificationTemplate.body = users.verificationTemplate.body.split(SITE_LINK).join(ADMIN_LINK)
    app.save(users)
  }
)
