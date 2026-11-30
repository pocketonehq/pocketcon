/// <reference path="../pb_data/types.d.ts" />

// Piers Courtney sponsors with Plug-In Solar, Explained instead of DoseDiary: his hidden DoseDiary card becomes the
// Plug-In Solar card and goes live. The logo is the site's own icon (favicon.svg rendered to 512px).

const SEED_DIR = `${__hooks}/../pb_migrations/1794700900_sponsor_plugin_solar`

migrate(
  (app) => {
    let r
    try {
      r = app.findFirstRecordByData('sponsors', 'name', 'DoseDiary')
    } catch (_) {
      r = new Record(app.findCollectionByNameOrId('sponsors'))
      r.set('sort', 30)
    }
    r.set('name', 'Plug-In Solar, Explained')
    r.set('url', 'https://www.pluginsolarexplained.co.uk')
    r.set('blurb', 'The independent UK guide to plug-in solar: rules, kits and real savings.')
    try {
      r.set('logo', $filesystem.fileFromPath(`${SEED_DIR}/pluginsolar.png`))
    } catch (err) {
      console.log(`sponsors: no logo for Plug-In Solar, Explained: ${err}`)
    }
    r.set('active', true)
    app.save(r)
  },
  (app) => {
    try {
      const r = app.findFirstRecordByData('sponsors', 'name', 'Plug-In Solar, Explained')
      r.set('name', 'DoseDiary')
      r.set('url', 'https://www.dosediary.app')
      r.set('blurb', 'Track your GLP-1 journey with confidence.')
      r.set('active', false)
      app.save(r)
    } catch (_) {}
  }
)
