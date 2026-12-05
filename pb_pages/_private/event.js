// Settings shared by every page.
module.exports = {
  date: 'Saturday, February 6, 2027',
  shortDate: 'February 6',
  // Starts 9am Pacific; no fixed end, it runs as long as the program does.
  time: '9am Pacific (17:00 UTC)',
  // Sponsor deals unlock at this moment too: keep START in pb_migrations/1794701000_sponsor_deals.js in step.
  // POCKETCON_STARTS_AT overrides it for local testing only (see that migration).
  startsAt: (typeof $os !== 'undefined' && $os.getenv('POCKETCON_STARTS_AT')) || '2027-02-06T17:00:00Z',
  discord: 'https://discord.gg/XkAetnQEuc',
  github: 'https://github.com/pocketonehq/pocketcon',
}
