// The page moved to /propose (it's for any topic, not only talks); keep old links, edit links included, working.
module.exports = {
  get(ctx) {
    return ctx.res.redirect('/propose' + ctx.req.url.search, { status: 301 })
  },
}
