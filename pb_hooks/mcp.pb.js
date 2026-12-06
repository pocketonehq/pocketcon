/// <reference path="../pb_data/types.d.ts" />

// PocketCon's MCP tools (PocketOne ext/mcp). Each wraps a REST endpoint and runs as whoever signed in to /mcp, so the
// collections' API rules decide what each caller gets: one tool per action, for speakers and organizers alike.
// Skipped where the server has no MCP endpoint ($mcp undefined).

if (typeof $mcp !== 'undefined') {
  const talkFields = {
    title: { type: 'string', description: 'Talk title (3–140 characters).' },
    format: { type: 'string', enum: ['talk', 'lightning', 'demo'], description: 'talk, lightning (5 min) or demo.' },
    abstract: { type: 'string', description: 'Optional: more on what the talk is about (20–2000 characters); blurb is the one line everyone sees.' },
    headline: { type: 'string', description: 'Speaker one-liner shown on the agenda, e.g. "creator of PocketOne".' },
    bio: { type: 'string', description: 'About the speaker.' },
    links: { type: 'string', description: 'URLs, one per line.' },
    name: { type: 'string', description: 'Speaker name (default: the account name).' },
    email: { type: 'string', description: 'Speaker email (default: the account email).' },
    blurb: { type: 'string', description: 'One line shown under the title in the After Party list (max 200).' },
    present: {
      type: 'boolean',
      description: "The creator wants to present it: up for the main program, or the After Party with their name on it. Only the creator's own records.",
    },
  }

  $mcp.addEndpoint({
    name: 'pocketcon_list_talks',
    title: 'List talks',
    description:
      'List talk proposals and After Party topics, newest first: one record each (present = its creator wants to present it). Speakers see their own; organizers (the PocketCon team) see all. Status "" means submitted.',
    method: 'GET',
    path: '/api/collections/talk_proposals/records',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['', 'reviewing', 'accepted', 'after_party', 'waitlisted', 'declined'] },
        userEmail: { type: 'string', description: "Only this speaker's talks (organizers)." },
      },
      additionalProperties: false,
    },
    request: ({ args, request }) => {
      const filters = []
      if (args.status !== undefined) filters.push(`status = ${JSON.stringify(args.status)}`)
      if (args.userEmail) filters.push(`user.email = ${JSON.stringify(args.userEmail)}`)
      return {
        ...request,
        query: { sort: 'sort,-created', perPage: 100, filter: filters.join(' && '), expand: 'user', fields: '*,expand.user.email' },
      }
    },
    response: ({ status, json, body }) => {
      if (status !== 200) throw new Error(body)
      return {
        talks: json.items.map((t) => ({
          id: t.id,
          title: t.title,
          format: t.format,
          status: t.status || 'submitted',
          sort: t.sort,
          speaker: t.name,
          headline: t.headline,
          present: t.present,
          blurb: t.blurb || undefined,
          account: t.expand?.user?.email,
          created: t.created,
        })),
      }
    },
  })

  $mcp.addEndpoint({
    name: 'pocketcon_propose_talk',
    title: 'Propose a talk',
    description:
      "Propose a talk for PocketCon 2027. It's yours by default; organizers can pass user (a users record id, find it with pb_list_records on users) to add a talk for someone else.",
    method: 'POST',
    path: '/api/collections/talk_proposals/records',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: { ...talkFields, user: { type: 'string', description: 'Team only: the speaker account id.' } },
      additionalProperties: false,
    },
    request: ({ args, auth, request }) => {
      const body = { ...args, present: true }
      if (!body.user) body.user = auth?.id
      if (!body.name && !args.user) body.name = auth?.getString('name') || ''
      if (!body.email && !args.user) body.email = auth?.email() || ''
      return { ...request, body }
    },
  })

  $mcp.addEndpoint({
    name: 'pocketcon_edit_talk',
    title: 'Edit a talk',
    description:
      "Change a talk proposal's fields (an After Party topic's too). Speakers can edit their own until it's accepted or declined; organizers can edit any.",
    method: 'PATCH',
    path: '/api/collections/talk_proposals/records/{id}',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'string', description: 'Talk id (from pocketcon_list_talks).' }, ...talkFields },
      additionalProperties: false,
    },
  })

  $mcp.addEndpoint({
    name: 'pocketcon_set_talk_status',
    title: 'Set talk status',
    description:
      'Organizers: accept, waitlist or decline a talk, or put it in the After Party (after_party: stays on the After Party list, in vote order, with the speaker named; declined takes it off the list), and set its agenda order (sort, ascending; accepted talks appear on the agenda and get a public page at /talks/ID).',
    method: 'PATCH',
    path: '/api/collections/talk_proposals/records/{id}',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string' },
        status: { type: 'string', enum: ['', 'reviewing', 'accepted', 'after_party', 'waitlisted', 'declined'] },
        sort: { type: 'integer', description: 'Agenda position (e.g. 10, 20, 30).' },
      },
      additionalProperties: false,
    },
  })

  // After Party topics: talk_proposals that aren't accepted or declined. Listing, votes and 🙋 go through
  // pb_hooks/topics.pb.js, which applies the page's rules (3 votes each, only topics on the list).
  $mcp.addEndpoint({
    name: 'pocketcon_list_topics',
    title: 'List After Party topics',
    description:
      "The After Party deep-dive topics, most votes first, with vote and 🙋 counts and the presenter once one is screened. Signed in: which ones you voted for or raised a hand on, and votesLeft (3 votes each). Organizers also get raisedHands: who has something to show on each.",
    method: 'GET',
    path: '/api/pocketcon/topics',
  })

  $mcp.addEndpoint({
    name: 'pocketcon_vote',
    title: 'Vote for a topic',
    description:
      "Vote for an After Party topic (vote: true, the default) or take your vote back (vote: false). Everyone gets 3 votes; take one back to move it. Topic ids come from pocketcon_list_topics.",
    method: 'POST',
    path: '/api/pocketcon/topics/{id}/vote',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'string', description: 'Topic id.' }, vote: { type: 'boolean', description: 'false takes the vote back.' } },
      additionalProperties: false,
    },
    request: ({ args, request }) => ({ ...request, method: args.vote === false ? 'DELETE' : 'POST', query: {} }),
  })

  $mcp.addEndpoint({
    name: 'pocketcon_show',
    title: "Say you've got something to show",
    description:
      "🙋 \"I've got something to show\" on an After Party topic (show: true, the default), or take it back (show: false). Tells the moderator to call on you when the topic comes up; it doesn't make you the presenter. No limit.",
    method: 'POST',
    path: '/api/pocketcon/topics/{id}/show',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'string', description: 'Topic id.' }, show: { type: 'boolean', description: 'false takes it back.' } },
      additionalProperties: false,
    },
    request: ({ args, request }) => ({ ...request, method: args.show === false ? 'DELETE' : 'POST', query: {} }),
  })

  $mcp.addEndpoint({
    name: 'pocketcon_suggest_topic',
    title: 'Suggest a topic',
    description:
      "Suggest an After Party topic: a title and one line. It's on the list right away for everyone to vote on. Pass present: true if you want to present it yourself (same as pocketcon_propose_talk). Change it later with pocketcon_edit_talk.",
    method: 'POST',
    path: '/api/collections/talk_proposals/records',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: { title: talkFields.title, blurb: talkFields.blurb, present: talkFields.present },
      additionalProperties: false,
    },
    request: ({ args, auth, request }) => ({ ...request, body: { ...args, present: !!args.present, user: auth?.id } }),
  })

  // The speaker profile on the dashboard: shown with your talk if you present one. request callbacks build the path
  // themselves: they run on their own, without this file's variables.
  const profileFields = {
    name: { type: 'string', description: 'Your name.' },
    headline: { type: 'string', description: 'One-line intro shown on the agenda, e.g. "creator of PocketOne" (max 120).' },
    bio: { type: 'string', description: 'About you (max 1000).' },
    links: { type: 'string', description: 'URLs, one per line (max 500).' },
  }

  $mcp.addEndpoint({
    name: 'pocketcon_get_profile',
    title: 'Get your profile',
    description: 'Your PocketCon profile: name, one-line intro, bio and links (shown with your talk if you present one).',
    method: 'GET',
    path: '/api/collections/users/records/me',
    request: ({ auth, request }) => ({ ...request, path: `/api/collections/users/records/${auth?.id}`, query: { fields: 'id,email,name,headline,bio,links' } }),
  })

  $mcp.addEndpoint({
    name: 'pocketcon_edit_profile',
    title: 'Edit your profile',
    description: "Change your PocketCon profile (fields you leave out stay). Talks you present show your intro, bio and links unless the talk has its own.",
    method: 'PATCH',
    path: '/api/collections/users/records/me',
    inputSchema: { type: 'object', properties: profileFields, additionalProperties: false },
    request: ({ auth, request }) => ({ ...request, path: `/api/collections/users/records/${auth?.id}`, query: { fields: 'id,email,name,headline,bio,links' } }),
  })

  $mcp.addEndpoint({
    name: 'pocketcon_list_sponsor_inquiries',
    title: 'List sponsor inquiries',
    description: 'Sponsorship inquiries, newest first. Companies see their own; organizers see all.',
    method: 'GET',
    path: '/api/collections/sponsor_inquiries/records',
    request: ({ request }) => ({ ...request, query: { sort: '-created', perPage: 100 } }),
  })

  $mcp.addEndpoint({
    name: 'pocketcon_sponsor_inquiry',
    title: 'Ask about sponsoring',
    description: "Send the PocketCon team a sponsorship inquiry (as on /sponsor). Follow it with pocketcon_list_sponsor_inquiries.",
    method: 'POST',
    path: '/api/collections/sponsor_inquiries/records',
    inputSchema: {
      type: 'object',
      required: ['company', 'website', 'name', 'email'],
      properties: {
        company: { type: 'string', description: 'Company (max 120).' },
        website: { type: 'string', description: 'https:// URL.' },
        name: { type: 'string', description: 'Your name.' },
        email: { type: 'string', description: 'Contact email.' },
        offer: { type: 'string', description: 'Optional: what attendees could get (max 1000).' },
        message: { type: 'string', description: 'Optional: anything else (max 2000).' },
      },
      additionalProperties: false,
    },
    request: ({ args, auth, request }) => ({ ...request, body: { ...args, user: auth?.id } }),
  })

  $mcp.addEndpoint({
    name: 'pocketcon_set_sponsor_status',
    title: 'Set sponsor status',
    description: 'Organizers: move a sponsorship inquiry to talking, confirmed or declined.',
    method: 'PATCH',
    path: '/api/collections/sponsor_inquiries/records/{id}',
    inputSchema: {
      type: 'object',
      required: ['id', 'status'],
      properties: { id: { type: 'string' }, status: { type: 'string', enum: ['', 'talking', 'confirmed', 'declined'] } },
      additionalProperties: false,
    },
  })

  $mcp.addEndpoint({
    name: 'pocketcon_list_offers',
    title: 'List offers',
    description:
      'Attendee offers. Signed-in attendees see the active ones; organizers see all house offers. Sponsor deals (sponsor set) are hidden until the con starts, except from the sponsor\'s own account.',
    method: 'GET',
    path: '/api/collections/offers/records',
    request: ({ request }) => ({ ...request, query: { sort: 'sort,created', perPage: 100 } }),
  })

  const offerFields = {
    title: { type: 'string' },
    description: { type: 'string' },
    url: { type: 'string', description: 'Where the offer is redeemed.' },
    code: { type: 'string', description: 'Discount code.' },
    cta: { type: 'string', description: 'Button text, e.g. "Get the deal".' },
    sort: { type: 'integer' },
    active: { type: 'boolean', description: 'Shown to attendees.' },
    sponsor: {
      type: 'string',
      description: "Sponsors: your sponsors record id, for your sponsor deal (one per sponsor; only url, description and cta are shown, from con day). Leave out for the team's house offers.",
    },
  }

  $mcp.addEndpoint({
    name: 'pocketcon_add_offer',
    title: 'Add an offer',
    description:
      "Add an attendee offer. Sponsors: your sponsor deal (pass sponsor, your sponsors record id; attendees get it on con day). Organizers: house offers (merch, a PocketHost deal).",
    method: 'POST',
    path: '/api/collections/offers/records',
    inputSchema: { type: 'object', required: ['title', 'url'], properties: offerFields, additionalProperties: false },
  })

  $mcp.addEndpoint({
    name: 'pocketcon_edit_offer',
    title: 'Edit an offer',
    description: 'Change an offer, e.g. set its url or code or turn it on with active: true. Sponsors edit their own deal; organizers the house offers.',
    method: 'PATCH',
    path: '/api/collections/offers/records/{id}',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'string' }, ...offerFields },
      additionalProperties: false,
    },
  })

  $mcp.addEndpoint({
    name: 'pocketcon_delete_offer',
    title: 'Delete an offer',
    description: 'Remove an offer: sponsors their own deal, organizers a house offer.',
    method: 'DELETE',
    path: '/api/collections/offers/records/{id}',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } }, additionalProperties: false },
  })

  $mcp.instructions(
    'PocketCon 2027 is a free online PocketBase conference on Saturday, February 6, 2027. pocketcon_* tools manage talk ' +
      'proposals (the agenda is the accepted talks, ordered by sort), the After Party deep-dive topics (every proposal that ' +
      "isn't accepted or declined: suggest one, vote with 3 votes each, 🙋 if you have something to show), your speaker " +
      'profile, sponsorship inquiries and attendee offers (a sponsor enters its own deal, hidden until con day). Organizers (users with organizer = true, set by a superuser) run the ' +
      'conference: they see everything and accept talks; everyone else sees only their own records.'
  )
}
