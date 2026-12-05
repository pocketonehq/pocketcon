// PocketCon sponsors: the active records of the sponsors collection, in sort order, with public fields only.
// The logo isn't a protected file, so anonymous visitors can load it. `deal` says whether the sponsor has an active
// sponsor deal (an offers record); the deal itself (its link and code) never goes into a page: attendees fetch it from
// the records API, whose rules keep it hidden until the con starts.
module.exports = {
  list: (app) => {
    const withDeal = new Set(app.findRecordsByFilter('offers', 'sponsor != "" && active = true', '', 0, 0).map((o) => o.getString('sponsor')))
    return app.findRecordsByFilter('sponsors', 'active = true', 'sort,created', 0, 0).map((r) => {
      const logo = r.getString('logo')
      return {
        id: r.id,
        name: r.getString('name'),
        url: r.getString('url'),
        blurb: r.getString('blurb'),
        logo: logo ? `/api/files/sponsors/${r.id}/${encodeURIComponent(logo)}` : '',
        deal: withDeal.has(r.id),
      }
    })
  },
}
