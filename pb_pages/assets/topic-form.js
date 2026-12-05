// The topic form from _private/topic-form.ejs: a title, one line and "I want to present this". Saving creates the
// talk_proposals record, or updates it when the form has data-edit="ID", then fires "pocketcon:proposal-saved" on the
// form with the record as detail; the page decides what happens next.
;(() => {
  const start = () => {
    const { pb, run } = PocketCon
    document.querySelectorAll('[data-topic-form]').forEach((form) => {
      const box = form.elements.present
      const hint = form.querySelector('[data-present-hint]')
      const submit = form.querySelector('[data-submit]')
      const paint = () => {
        hint.hidden = !box.checked
        submit.textContent = form.dataset.edit ? 'Save changes' : box.checked ? 'Propose it' : 'Suggest it'
      }
      box.addEventListener('change', paint)
      form.addEventListener('pocketcon:paint', paint)
      paint()

      form.addEventListener('submit', (e) => {
        e.preventDefault()
        const data = { title: form.elements.title.value.trim(), blurb: form.elements.blurb.value.trim(), present: box.checked }
        run(form, async () => {
          const rec = form.dataset.edit
            ? await pb.collection('talk_proposals').update(form.dataset.edit, data)
            : await pb.collection('talk_proposals').create({ ...data, user: pb.authStore.record.id })
          form.dispatchEvent(new CustomEvent('pocketcon:proposal-saved', { detail: rec }))
        })
      })
    })
  }
  if (window.PocketCon?.ready) start()
  else document.addEventListener('pocketcon:ready', start)
})()
