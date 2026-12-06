# PocketCon 2027

The site for **PocketCon 2027**, a free online PocketBase conference on Saturday, February 6, 2027. It streams on [Discord](https://discord.gg/XkAetnQEuc).

Live at **https://pocketcon.dev** (also https://pocketcon.pockethost.io).

Built with [PocketPages](https://pocketpages.dev) and hosted on [PocketHost](https://pockethost.io).

## Develop

The site is a [PocketPages v1](https://pocketpages.dev) app (`pb_pages/`) served by the PocketOne binary, which has PocketPages built in. No npm install.

```bash
pocketone superuser upsert admin@example.com password --dir=pb_data
pocketone serve --dev --dir=pb_data --migrationsDir=pb_migrations --publicDir=pb_public --hooksDir=pb_hooks
```

Pages are in `pb_pages` (`+layout.ejs` is the shared header and footer; `_private/event.js` holds the date and links; `_private/splash.svg` is generated from `design/tshirt-v2.html` by `design/splash.py`; the link-preview card `pb_public/og.png` is rendered from `design/og.html` by `design/render.sh`). The CSS and scripts are in `pb_pages/assets/`, linked through `asset()` so each change gets a new URL; the favicon, calendar file and link-preview card are in `pb_public`. Registration (Google or GitHub only: no email and password sign-in, since the site has no outgoing email provider to verify addresses; the `users` collection has password auth off, auth rule `verified = true` and new accounts only through a provider sign-in, in `pb_migrations/1794701400_users_verified_only.js`; an old email account carries over when its owner signs in with Google or GitHub using the same email), talk proposals and attendee offers use the PocketBase JS SDK against the site's own API; the collections and their access rules are in `pb_migrations/`. Proposals are only visible to their owner (and organizers); offers only to signed-in users, and sponsor deals only from con day.

### Sponsor deals

Each sponsor can give attendees a deal: a redemption URL, with optional details and button text. It's an `offers` record with `sponsor` set (one per sponsor); a sponsor that never enters a URL has no deal. The sponsor's own account (the sponsor record's `user`) enters it on its dashboard under **Your sponsor deal** (or via the API, or `pocketcon_add_offer` / `pocketcon_edit_offer` over MCP); a superuser can set it in the admin. The link stays secret until the con starts, enforced by the `offers` API rules (`pb_migrations/1794701000_sponsor_deals.js`): before then only the sponsor's own account and superusers can read a sponsor deal, not organizers; from `startsAt` every signed-in attendee can. Pages never render a deal: every sponsor card (home page, `/sponsors`) shows an **Unlock sponsor deal** tickler and the dashboard a **Sponsor deals** list (`pb_pages/assets/deals.js`), locked for everyone until the con starts whether or not a deal is behind it: signed out it says "register", registered it says "goes live February 6"; from then it shows the link, or asks people to contact the sponsor for details. The unlock time in that migration must match `startsAt` in `_private/event.js`; to try the unlocked state locally, run the migrations on a fresh database and serve with `POCKETCON_STARTS_AT=2020-01-01T00:00:00Z` set.

### Attendee count

The home page shows the registered count beside the countdown, in one stats panel (`pb_pages/_private/attendees.js`): one COUNT of `users` that are verified and not organizers, so unconfirmed email sign-ups and the team don't count. Only the number reaches the page.

### After Party topics

The After Party is the last agenda item: deep dives that run as huddles around a topic, in vote order, with Ben moderating. A topic and a talk proposal are the same record, in **talk_proposals** (`pb_migrations/1794701300_after_party_topics.js`): every proposal that isn't accepted or declined is an After Party topic, shown with its counts on the home page and the dashboard (`_private/dive-votes.ejs`, `_private/topics.js`). Only the title, the one line, the counts and a screened presenter's name are public.

- **Suggest:** one form (`_private/topic-form.ejs`, `/assets/topic-form.js`), under the topics (home page, dashboard) and on `/propose` (`/speak` redirects there): a title and one line, shown right away. Ticking **I want to present this** (`present`; ticked on `/propose?present=1`, where the "Propose a talk" buttons go) puts it up for the main program. Only a topic's creator can present it.
- **Speaker profile:** the dashboard's **Your profile** (name, one-line intro, bio, links on `users`). A presenter's agenda page reads it (`_private/talks.js`); `pb_hooks/proposals.pb.js` copies their name and email onto the proposal for `/review` and the speaker emails. Proposals from before this keep their own intro, bio, links and abstract.
- **Screening:** organizers screen presenters on `/review`: **Accepted** puts it on the agenda with only its presenter (no votes or 🙋 there); **After Party** keeps it on the list with the presenter's name; **Declined** takes it off the list, as does **Hide it** for duplicates and spam.
- **Vote:** `users.deep_dives`, 3 per attendee (`maxVotes` in `topics.js`, enforced by the field's `maxSelect`). A banner above the topics counts them down (signed out, it has the Register to vote button); once they're spent the other topics dim. Votes on a topic that's gone (declined, or moved to the agenda) stop counting and are dropped on the attendee's next save.
- **🙋 I've got something to show:** `users.dive_shows`, on After Party topics only. Not screened and no commitment; `/review` lists who, so the moderator knows who to ask.

Counts come from the `deep_dive_tally` view (organizers only in the API; the pages read it with the app). `/assets/votes.js` makes the 👍 and 🙋 controls work.

### Organizers

Organizers run the conference without being superusers: they see every talk proposal, sponsorship inquiry and offer, accept or decline talks, set the agenda order, add talks for speakers, and manage offers and sponsors. The sponsors on the home page and `/sponsors` are the active records of **sponsors**, each tied to the sponsor's user account once they have one, with an optional logo (no `url` means the card doesn't link); add and edit them in the admin (`pb_migrations/1794700800_sponsors.js`). Their screen is `/review` (talk status and agenda order, sponsorship status, After Party topics with votes, who has something to show and who wants to present), linked from the dashboard; the dashboard itself shows only their own records, like everyone's. To make someone an organizer, a superuser opens their record in **users** in the admin dashboard (`/_/`) and turns on `organizer`. Users can't set it themselves, on sign-up or later (`pb_migrations/1794700600_organizers.js`).

### Sign-in setup (`/setup`)

`/setup` turns on GitHub and Google sign-in for the `users` collection. Each provider gets two callback URLs: `/api/oauth2-redirect` (the register page's popup sign-in) and `/api/_c/oauth/v1/provider/callback` (the MCP endpoint's sign-in page, from PocketOne's `oauth/v1` contract). A provider missing the second still works on the register page, but an agent signing in to `/mcp` with GitHub or Google gets `redirect_uri_mismatch`. Only superusers can use it (it reuses the admin dashboard's session, so sign in at `/_/` first). To test the GitHub flow without github.com, run the mock and point a dev server at it (the overrides only work with `--dev`):

```bash
python3 dev/mock-github.py 8139
```

```bash
OAUTHSETUP_GITHUB_WEB=http://127.0.0.1:8139 OAUTHSETUP_GITHUB_API=http://127.0.0.1:8139 pocketone serve --dev --dir=pb_data --migrationsDir=pb_migrations --publicDir=pb_public
```

### MCP tools (`pb_hooks/mcp.pb.js`)

On a PocketOne server with MCP (`/mcp`), `pb_hooks/mcp.pb.js` adds PocketCon tools for agents, covering what the site does:

- Talks: `pocketcon_list_talks`, `pocketcon_propose_talk`, `pocketcon_edit_talk` (including `present`), `pocketcon_set_talk_status`.
- After Party topics: `pocketcon_list_topics` (counts, your votes and 🙋, `votesLeft`; organizers also get `raisedHands`), `pocketcon_vote` and `pocketcon_show` (pass `false` to take it back), `pocketcon_suggest_topic`.
- Your profile: `pocketcon_get_profile`, `pocketcon_edit_profile` (name, intro, bio, links).
- Sponsors and offers: `pocketcon_sponsor_inquiry`, `pocketcon_list_sponsor_inquiries`, `pocketcon_set_sponsor_status`, `pocketcon_list_offers`, `pocketcon_add_offer`, `pocketcon_edit_offer`, `pocketcon_delete_offer`.

Each wraps one REST endpoint and runs as whoever signed in, so the collection rules decide: speakers propose and edit their own talks until they're accepted; organizers see everything, accept talks and set the agenda order. Topics, votes and 🙋 go through `pb_hooks/topics.pb.js` (`/api/pocketcon/topics`), which applies the page's rules: 3 votes each, only topics still on the list. A feature added to the site gets its tool in the same change. Where the server has no MCP endpoint the file does nothing.

```bash
claude mcp add --transport http pocketcon http://127.0.0.1:8090/mcp
```

`pb_hooks/scopes.pb.js` registers token scopes (`pocketcon:talks_read`, `pocketcon:talks_write`, `pocketcon:topics_read`, `pocketcon:topics_vote`, `pocketcon:profile`, and read/write for sponsors and offers). When an agent connects, the consent page offers **Full access** or **Only these**; a connection limited to `pocketcon:talks_read` sees only the tools that read talks, and anything else is refused. The collection rules don't change. Where the server has no API tokens the file does nothing.

## Deploy

Pushes to `main` deploy with `pocketone deploy --restart`, so new migrations run (see `.github/workflows/deploy.yml`) to the remote in `.pocketbase/remotes.json`, https://pocketcon.dev. The workflow needs a `POCKETHOST_TOKEN` secret, passed to `pocketone` as `P1_TOKEN`: a PocketHost API token from the dashboard (`pbt_...`, scope `instances` or `instances=<pocketcon's id>`; an older `ph_pat_...` works too), or a pocketcon.dev superuser API token with the `deploy` scope.

By hand, with [PocketOne](https://pocketone.dev) installed:

```bash
pocketone login
pocketone deploy
```

Migrations take effect when the app restarts: `pocketone deploy --restart`, or `pocketone restart` later.

## License

MIT
