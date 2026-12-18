const get = id => document.getElementById(id)
const login = get('login'), editor = get('editor'), projects = get('projects')
const message = text => { get('status').textContent = text }
function signedOut() {
  editor.hidden = get('logout').hidden = true
  login.hidden = false
  login.reset()
}
async function request(path, method = 'GET', body) {
  const response = await fetch('/api/' + path, {
    method, headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
  })
  if (response.status === 401) {
    signedOut()
    throw Error(path === 'login' ? 'Incorrect email or password.' :
      path === 'me' ? '' : 'Session expired. Sign in again.')
  }
  if (response.status === 503) throw Error('Editing is disabled. Run npm run setup on the server and restart.')
  if (response.status === 429) throw Error('Please wait a minute before trying again.')
  if (!response.ok) throw Error('Request failed. Check your entries and server configuration.')
  if (response.status !== 204) return response.json()
}
function addProject(data = {}) {
  const card = get('card').content.firstElementChild.cloneNode(true)
  for (const input of card.querySelectorAll('[name]')) input.value = data[input.name] || ''
  card.querySelector('button').onclick = () => {
    if (confirm('Remove this project from the draft?')) card.remove()
  }
  projects.append(card)
  return card
}
get('add').onclick = () => {
  if (projects.children.length >= 30) return message('You can publish up to 30 projects.')
  addProject().querySelector('input').focus()
}
async function load() {
  await request('me')
  const data = await request('portfolio')
  login.hidden = true
  editor.hidden = get('logout').hidden = false
  editor.elements.bio.value = data.bio
  editor.elements.skills.value = data.skills
  projects.replaceChildren()
  data.projects.forEach(addProject)
  message('')
}
const report = error => message(error.message)
login.onsubmit = async event => {
  event.preventDefault()
  try {
    await request('login', 'POST', Object.fromEntries(new FormData(login)))
    await load()
  } catch (error) { report(error) }
  finally { login.elements.password.value = '' }
}
editor.onsubmit = async event => {
  event.preventDefault()
  const cards = Array.from(projects.children, card =>
    Object.fromEntries(Array.from(card.querySelectorAll('[name]'), input => [input.name, input.value])))
  try {
    await request('portfolio', 'PUT', {
      bio: editor.elements.bio.value, skills: editor.elements.skills.value, projects: cards
    })
    message('Published. Refresh the portfolio to see your changes.')
  } catch (error) { report(error) }
}
get('logout').onclick = async () => {
  try {
    await request('logout', 'POST', {})
    signedOut()
    message('Signed out.')
  } catch (error) { report(error) }
}
editor.oninput = () => message('Unsaved changes')
load().catch(report)
