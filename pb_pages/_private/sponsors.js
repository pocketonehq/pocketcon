// PocketCon sponsors: the active records of the sponsors collection, in sort order, with public fields only.
// The logo isn't a protected file, so anonymous visitors can load it.
module.exports = {
  list: (app) =>
    app.findRecordsByFilter('sponsors', 'active = true', 'sort,created', 0, 0).map((r) => {
      const logo = r.getString('logo')
      return {
        name: r.getString('name'),
        url: r.getString('url'),
        blurb: r.getString('blurb'),
        logo: logo ? `/api/files/sponsors/${r.id}/${encodeURIComponent(logo)}` : '',
      }
    }),
}
