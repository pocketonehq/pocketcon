/// <reference path="../pb_data/types.d.ts" />

// Registering sends the verification email, however the account is created (the register page, the API). An account
// can't sign in until it's verified (the users auth rule, pb_migrations/1794701400_users_verified_only.js). Accounts
// that arrive verified (Google, GitHub) get nothing. A mail failure doesn't undo the account: /register and /signin
// have a resend button.

onRecordCreateRequest((e) => {
  e.next()
  const r = e.record
  if (r.verified() || !r.email()) return
  try {
    $mails.sendRecordVerification(e.app, r)
  } catch (err) {
    e.app.logger().error('verification email failed', 'user', r.id, 'error', String(err))
  }
}, 'users')
