const {readFileSync} = require('node:fs')
const page = readFileSync(__dirname + '/Portfolio.html', 'utf8')
const [, bio, skills] = page.match(/<!-- bio -->\s*<p>(.*?)<\/p>\s*<strong>(.*?)<\/strong>/s)
const projects = Array.from(page.matchAll(/<article><h3>(.*?)<\/h3><p>(.*?)<\/p><strong>(.*?)<\/strong><\/article>/g),
  ([, title, description, tags]) => ({title, description, tags}))
const initial = {bio, skills, projects}

function clean(data) {
  function field(value, limit) {
    if (typeof value !== 'string' || !value.trim() || value.length > limit) throw Error('Invalid text')
    return value.trim()
  }
  if (!Array.isArray(data.projects) || data.projects.length > 30) throw Error('Invalid projects')
  return {bio: field(data.bio, 1200), skills: field(data.skills, 250),
    projects: data.projects.map(p => ({
      title: field(p.title, 80), description: field(p.description, 500), tags: field(p.tags, 150)
    }))}
}
function escapeHTML(s) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}
function render(data) {
  const cards = data.projects.map(p =>
    '<article><h3>' + escapeHTML(p.title) + '</h3><p>' + escapeHTML(p.description) +
    '</p><strong>' + escapeHTML(p.tags) + '</strong></article>').join('\n')
  return page.replace(/<!-- projects -->.*?<!-- \/projects -->/s, () => cards || '<p>New projects coming soon.</p>')
    .replace(/<!-- bio -->.*?<!-- \/bio -->/s, () =>
      '<p>' + escapeHTML(data.bio) + '</p><strong>' + escapeHTML(data.skills) + '</strong>')
}
async function openStore(url, file = 'portfolio.sqlite') {
  const schema = 'CREATE TABLE IF NOT EXISTS portfolio (id INTEGER PRIMARY KEY, content MEDIUMTEXT NOT NULL)'
  const select = 'SELECT content FROM portfolio WHERE id = 1'
  const update = 'UPDATE portfolio SET content = ? WHERE id = 1'
  const seed = [JSON.stringify(initial)]
  if (url) {
    const pool = require('mysql2/promise').createPool(url)
    await pool.query(schema)
    await pool.execute('INSERT IGNORE INTO portfolio VALUES (1, ?)', seed)
    return {
      async read() { return JSON.parse((await pool.query(select))[0][0].content) },
      write: data => pool.execute(update, [JSON.stringify(data)]),
      close: () => pool.end()
    }
  }
  const db = new (require('node:sqlite').DatabaseSync)(file)
  db.exec(schema)
  db.prepare('INSERT OR IGNORE INTO portfolio VALUES (1, ?)').run(...seed)
  return {
    read: () => JSON.parse(db.prepare(select).get().content),
    write: data => db.prepare(update).run(JSON.stringify(data)),
    close: () => db.close()
  }
}
module.exports = {openStore, render, clean}
