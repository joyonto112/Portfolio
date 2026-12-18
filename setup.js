const {writeFileSync} = require('node:fs')
const {createInterface} = require('node:readline/promises')
const {Writable} = require('node:stream')
const {createAdmin} = require('./auth')

async function setup() {
  if (!process.stdin.isTTY) throw Error('Run setup from an interactive terminal.')
  let hidden = false
  const output = new Writable({write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk)
    done()
  }})
  const rl = createInterface({input: process.stdin, output, terminal: true})
  try {
    const email = (await rl.question('Admin email: ')).trim()
    hidden = true
    process.stdout.write('Password (15–256 characters, hidden): ')
    const password = await rl.question('')
    process.stdout.write('\nRepeat password: ')
    if (password !== await rl.question('')) throw Error('Passwords differ.')
    const admin = await createAdmin(email, password)
    writeFileSync('.admin.json', JSON.stringify(admin), {mode: 0o600, flag: 'wx'})
    console.log('\nAdmin created. Run npm start.')
  } finally { rl.close() }
}
setup().catch(error => { console.error(error.message); process.exitCode = 1 })
