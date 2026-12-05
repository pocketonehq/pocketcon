// The topic / talk form from _private/topic-form.ejs. "I want to present this" shows the talk fields (a disabled
// fieldset is left out of the form and of validation, so a plain topic needs only a title). Saving creates the
// talk_proposals record, or updates it when the form has data-edit="ID", then fires "pocketcon:proposal-saved" on the
// form with the record as detail; the page decides what happens next.
;(() => {
  const TALK_FIELDS = ['name', 'headline', 'email', 'format', 'abstract', 'bio', 'links']
  const start = () => {
    const { pb, run } = PocketCon
    document.querySelectorAll('[data-topic-form]').forEach((form) => {
      const box = form.elements.present
      const talk = form.querySelector('[data-talk-fields]')
      const submit = form.querySelector('[data-submit]')
      const paint = () => {
        talk.hidden = talk.disabled = !box.checked
        if (box.checked && !form.elements.email.value) form.elements.email.value = pb.authStore.record?.email || ''
        submit.textContent = form.dataset.edit ? 'Save changes' : box.checked ? 'Submit proposal' : 'Suggest it'
      }
      box.addEventListener('change', paint)
      form.addEventListener('pocketcon:paint', paint)
      paint()

      form.addEventListener('submit', (e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(form))
        data.present = box.checked
        for (const k of ['title', 'blurb']) data[k] = (data[k] || '').trim()
        // Unticking keeps the talk details in the record but they're no longer asked for; nothing to send.
        if (!box.checked) TALK_FIELDS.forEach((k) => delete data[k])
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
