const {argon2, randomBytes, timingSafeEqual} = require('node:crypto')
const {promisify} = require('node:util')

async function derive(password, salt) {
  return promisify(argon2)('argon2id', {
    message: Buffer.from(password), nonce: Buffer.from(salt, 'hex'),
    parallelism: 1, memory: 65536, passes: 3, tagLength: 32
  })
}

async function createAdmin(email, password) {
  if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 15 || password.length > 256)
    throw Error('Enter an email and a password between 15 and 256 characters.')
  const salt = randomBytes(16).toString('hex')
  return {email, salt, hash: (await derive(password, salt)).toString('hex')}
}

async function verify(admin, email, password) {
  const hash = await derive(password, admin.salt)
  return timingSafeEqual(hash, Buffer.from(admin.hash, 'hex')) && email === admin.email
}
module.exports = {createAdmin, verify}
