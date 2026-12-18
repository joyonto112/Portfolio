const express = require('express')
const {randomBytes} = require('node:crypto')
const {readFileSync} = require('node:fs')
const {verify} = require('./auth')
const {openStore, render, clean} = require('./content')

function createApp(store, admin, origin, now = Date.now) {
  const app = express()
  app.disable('x-powered-by')
  const secure = origin.startsWith('https://')
  const name = secure ? '__Host-admin' : 'admin'
  const ttl = 3600000
  const cookie = {httpOnly: true, sameSite: 'strict', secure, path: '/'}
  let session, attempts = [], busy = false
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store'
    })
    next()
  })
  app.use('/assets', express.static(__dirname + '/assets'))
  app.get(['/', '/Portfolio.html', '/index.html'], async (req, res) => res.send(render(await store.read())))
  app.get('/api/portfolio', async (req, res) => res.json(await store.read()))
  app.get('/admin', (req, res) => res.sendFile(__dirname + '/admin.html'))
  app.use('/api', (req, res, next) => {
    if (req.method !== 'GET' && (req.get('Origin') !== origin || !req.is('application/json')))
      return res.sendStatus(403)
    next()
  }, express.json({limit: '128kb'}))
  app.post('/api/login', async (req, res) => {
    if (!admin) return res.sendStatus(503)
    const {email, password} = req.body || {}
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 256)
      return res.sendStatus(400)
    attempts = attempts.filter(t => now() - t < 60000)
    if (busy || attempts.length >= 5) return res.sendStatus(429)
    attempts.push(now())
    busy = true
    try {
      if (!await verify(admin, email, password)) return res.sendStatus(401)
      attempts = []
      session = {id: randomBytes(32).toString('hex'), expires: now() + ttl}
      res.cookie(name, session.id, {...cookie, maxAge: ttl}).sendStatus(204)
    } finally { busy = false }
  })
  app.use('/api', (req, res, next) => {
    if (!session || session.expires <= now() ||
        !(req.get('Cookie') || '').split(/;\s*/).includes(name + '=' + session.id))
      return res.sendStatus(401)
    next()
  })
  app.get('/api/me', (req, res) => res.json({email: admin.email}))
  app.post('/api/logout', (req, res) => {
    session = null
    res.clearCookie(name, cookie).sendStatus(204)
  })
  app.put('/api/portfolio', async (req, res) => {
    let data
    try { data = clean(req.body) } catch { return res.sendStatus(400) }
    await store.write(data)
    res.sendStatus(204)
  })
  app.use((error, req, res, next) => res.sendStatus(error.status || 500))
  return app
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000)
  const local = 'http://localhost:' + port
  const origin = process.env.ORIGIN || local
  if (new URL(origin).origin !== origin || (origin !== local && !origin.startsWith('https://')))
    throw Error('Use an HTTPS origin without a trailing slash.')
  let admin
  try { admin = JSON.parse(readFileSync('.admin.json', 'utf8')) }
  catch (e) { if (e.code !== 'ENOENT') throw e; console.warn('Read-only. Run npm run setup to enable editing.') }
  openStore(process.env.MYSQL_URL).then(store => {
    createApp(store, admin, origin).listen(port, '127.0.0.1', () => console.log(origin))
  })
}
module.exports = createApp
