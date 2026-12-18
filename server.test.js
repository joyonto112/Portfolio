const test = require('node:test')
const assert = require('node:assert/strict')
const {once} = require('node:events')
const {randomUUID} = require('node:crypto')
const createApp = require('./server')
const {openStore} = require('./content')
const {createAdmin} = require('./auth')

test('public privacy, authorization and session lifecycle', async t => {
  const store = await openStore(null, ':memory:')
  const credentials = {email: 'owner@example.org', password: randomUUID()}
  const admin = await createAdmin(credentials.email, credentials.password)
  const origin = 'https://example.org'
  let clock = 0, cookie = ''
  const server = createApp(store, admin, origin, () => clock).listen(0,'127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close(); store.close() })
  const base = 'http://127.0.0.1:' + server.address().port
  function call(path, method = 'GET', body, source = origin) {
    return fetch(base + path, {method, body: JSON.stringify(body),
      headers: {cookie, origin: source, 'content-type': 'application/json'}})
  }
  for (const route of ['/', '/Portfolio.html', '/api/portfolio', '/assets/site.css']) {
    const res = await call(route)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('set-cookie'), null)
    assert.doesNotMatch(await res.text(), /<form|<script|file:\/\/\/|owner@example|admin\.json/)
  }
  assert.equal((await call('/.admin.json')).status, 404)
  const data = await (await call('/api/portfolio')).json()
  assert.equal(data.projects.length, 3)
  const save = () => call('/api/portfolio','PUT',data)
  assert.equal((await save()).status, 401)
  const login = () => call('/api/login','POST',credentials)
  assert.equal((await call('/api/login','POST',{...credentials,password:'wrong'})).status, 401)
  const res = await login()
  assert.equal(res.status, 204)
  const header = res.headers.get('set-cookie')
  for (const flag of ['Secure','HttpOnly','SameSite=Strict','__Host-admin']) assert.ok(header.includes(flag))
  cookie = header.split(';')[0]
  assert.equal((await call('/api/portfolio','PUT',data,'https://other.example')).status, 403)
  assert.equal((await call('/api/portfolio','PUT',{})).status, 400)
  data.projects.pop()
  data.bio = '<script>alert(1)</script>'
  assert.equal((await save()).status, 204)
  assert.match(await (await call('/')).text(), /&lt;script&gt;/)
  assert.equal((await call('/api/logout','POST',{})).status, 204)
  assert.equal((await save()).status, 401)
  cookie = (await login()).headers.get('set-cookie').split(';')[0]
  clock += 3600001
  assert.equal((await save()).status, 401)
})
