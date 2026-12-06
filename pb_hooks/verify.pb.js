/// <reference path="../pb_data/types.d.ts" />

// Registering sends the verification email, however the account is created (the register page, the API). An account
// can't sign in until it's verified (the users auth rule, pb_migrations/1794701400_users_verified_only.js). A mail
// failure doesn't undo the account: /register and /signin have a resend button.
//
// Google and GitHub sign-ups get nothing: PocketBase creates the account through this same create request with
// verified still false, then marks it verified itself when the provider's email matches (context "oauth2").

onRecordCreateRequest((e) => {
  e.next()
  const r = e.record
  if (r.verified() || !r.email() || e.requestInfo().context === 'oauth2') return
  try {
    $mails.sendRecordVerification(e.app, r)
  } catch (err) {
    e.app.logger().error('verification email failed', 'user', r.id, 'error', String(err))
  }
}, 'users')
