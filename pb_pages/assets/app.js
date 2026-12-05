// Shared client code: the PocketBase SDK on this site's own API, sign-in state and form helpers.
;(() => {
  const pb = new PocketBase(location.origin)

  // PocketBase answers 401 to any request that carries an expired or unknown token (pbRejectUnknownToken),
  // even public ones like auth-methods. So never send a stale token: drop an expired one now, and drop the
  // stored one whenever the server rejects it.
  if (pb.authStore.token && !pb.authStore.isValid) pb.authStore.clear()
  pb.afterSend = (response, data) => {
    if (response.status === 401 && pb.authStore.token) pb.authStore.clear()
    return data
  }

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

  // A readable message from a PocketBase error, including field errors ("email: must be unique").
  const message = (err) => {
    const fields = err?.response?.data || {}
    const parts = Object.entries(fields).map(([k, v]) => `${k}: ${v?.message || v}`)
    if (err?.status === 400 && /authenticate/i.test(err?.message || '')) return 'Wrong email or password.'
    if (fields.email?.code === 'validation_not_unique') return 'That email is already registered. Use "I\'m already registered".'
    return parts.length ? parts.join(' · ') : err?.message || String(err)
  }

  // Run a form action: disables its buttons, shows errors in its [data-error].
  const run = async (form, fn) => {
    const errBox = form.querySelector('[data-error]')
    const buttons = form.querySelectorAll('button')
    buttons.forEach((b) => (b.disabled = true))
    if (errBox) errBox.hidden = true
    try {
      await fn()
    } catch (err) {
      if (errBox) {
        errBox.textContent = message(err)
        errBox.hidden = false
      }
    } finally {
      buttons.forEach((b) => (b.disabled = false))
    }
  }

  const render = () => {
    const signedIn = pb.authStore.isValid && pb.authStore.record?.collectionName === 'users'
    document.querySelectorAll('[data-signed-in]').forEach((el) => (el.hidden = !signedIn))
    document.querySelectorAll('[data-signed-out]').forEach((el) => (el.hidden = signedIn))
    document.querySelectorAll('[data-email]').forEach((el) => (el.textContent = signedIn ? pb.authStore.record.email : ''))
    // Links that become Dashboard once signed in (top nav chip, home Register button).
    // data-account holds the signed-out label; empty means "Sign in".
    document.querySelectorAll('[data-account]').forEach((a) => {
      a.textContent = signedIn ? 'Dashboard' : a.dataset.account || 'Sign in'
      a.href = signedIn ? '/dashboard' : a.dataset.account ? '/register' : '/signin'
    })
  }

  pb.authStore.onChange(render)
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-sign-out]')) pb.authStore.clear()
  })

  window.PocketCon = { pb, esc, message, run }
  render()

  // Refresh a stored login (drops it if the account is gone), then let pages start.
  // Deferred scripts that load after this may have missed the event: they check PocketCon.ready.
  const ready = () => {
    window.PocketCon.ready = true
    document.dispatchEvent(new Event('pocketcon:ready'))
  }
  if (pb.authStore.isValid) {
    pb.collection('users')
      .authRefresh()
      .catch(() => pb.authStore.clear())
      .finally(ready)
  } else ready()
})()
