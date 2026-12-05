// PocketCon sponsors: the active records of the sponsors collection, in sort order, with public fields only.
// The logo isn't a protected file, so anonymous visitors can load it. Sponsor deals never go into a page: attendees
// fetch them from the records API, whose rules keep them hidden until the con starts.
module.exports = {
  list: (app) =>
    app.findRecordsByFilter('sponsors', 'active = true', 'sort,created', 0, 0).map((r) => {
      const logo = r.getString('logo')
      return {
        id: r.id,
        name: r.getString('name'),
        url: r.getString('url'),
        blurb: r.getString('blurb'),
        logo: logo ? `/api/files/sponsors/${r.id}/${encodeURIComponent(logo)}` : '',
      }
    }),
}
