// The registered-attendee count on the home page. Only a number leaves here, never user data.
// Counted: verified accounts that aren't organizers. Unverified email sign-ups (never confirmed, often typos or
// bots) and the organizers running the con are left out. Superusers live in their own collection, so never count.
// One COUNT query per page view; cheap at this size, no cache needed.
module.exports = {
  count: (app) => app.countRecords('users', $dbx.exp('verified = TRUE AND organizer = FALSE')),
}
