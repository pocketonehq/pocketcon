/// <reference path="../pb_data/types.d.ts" />

// Sponsors shown on the home page and /sponsors. Each one belongs to the user account behind it (empty until the
// sponsor signs up; link it then). Anyone can see active sponsors; organizers add and edit them (in the admin). logo
// is a public image; without a url the card doesn't link.

const SEED_DIR = `${__hooks}/../pb_migrations/1794700800_sponsors`

// The first sponsors, each tied to its account on pocketcon.dev where it has one. An account that doesn't exist (a
// fresh local database) is left empty.
const SEED = [
  {
    user: 'jeodo64p4s40c72', // Ben Allfree
    name: 'PocketHost',
    url: 'https://pockethost.io',
    blurb: 'PocketBase hosting, simplified.',
    logo: 'pockethost.png',
  },
  {
    user: 'pumhgbrtvh48850', // Samuel Wyndham
    name: 'Sign365',
    url: 'https://sign365.com.au',
    blurb: 'Your offline digital forms, simplified.',
    logo: 'sign365.png',
  },
  {
    user: '', // Piers Courtney, no account yet
    active: false, // hidden until Piers clears it
    name: 'DoseDiary',
    url: 'https://www.dosediary.app',
    blurb: 'Track your GLP-1 journey with confidence.',
    logo: 'dosediary.png',
  },
]

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    const sponsors = new Collection({
      type: 'base',
      name: 'sponsors',
      listRule: 'active = true || @request.auth.organizer = true',
      viewRule: 'active = true || @request.auth.organizer = true',
      createRule: '@request.auth.organizer = true',
      updateRule: '@request.auth.organizer = true',
      deleteRule: '@request.auth.organizer = true',
      fields: [
        { type: 'relation', name: 'user', collectionId: users.id, maxSelect: 1 },
        { type: 'text', name: 'name', required: true, max: 120 },
        { type: 'url', name: 'url' },
        { type: 'text', name: 'blurb', max: 300 },
        {
          type: 'file',
          name: 'logo',
          maxSelect: 1,
          maxSize: 2 * 1024 * 1024,
          mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
        },
        { type: 'number', name: 'sort', onlyInt: true },
        { type: 'bool', name: 'active' },
        { type: 'autodate', name: 'created', onCreate: true },
        { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
      ],
    })
    app.save(sponsors)

    SEED.forEach((s, i) => {
      const r = new Record(sponsors)
      if (s.user) {
        try {
          app.findRecordById('users', s.user)
          r.set('user', s.user)
        } catch (_) {}
      }
      r.set('name', s.name)
      if (s.url) r.set('url', s.url)
      r.set('blurb', s.blurb)
      // The seed images ship beside this file; if the host lays the app out differently, the sponsor goes in without
      // a logo (add it in the admin) rather than failing the migration and the deploy with it.
      try {
        r.set('logo', $filesystem.fileFromPath(`${SEED_DIR}/${s.logo}`))
      } catch (err) {
        console.log(`sponsors seed: no logo for ${s.name}: ${err}`)
      }
      r.set('sort', (i + 1) * 10)
      r.set('active', s.active !== false)
      app.save(r)
    })
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('sponsors'))
    } catch (_) {}
  }
)
