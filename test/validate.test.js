const test = require('node:test')
const assert = require('node:assert/strict')
const { validateProfile, normalizeProfile, validateUsername } = require('../lib/validate')

const server = { host: 'play.example.com', port: 25565, auth: 'offline' }

test('validates a single bot username (legacy format)', () => {
  const { error, value } = validateProfile({ name: 'Main', ...server, username: 'Steve' })
  assert.equal(error, undefined)
  assert.deepEqual(value.bots, ['Steve'])
  assert.equal(value.username, 'Steve')
})

test('validates a roster of multiple usernames and deduplicates', () => {
  const bots = Array.from({ length: 10 }, (_, i) => `Farmer_${i + 1}`)
  const { error, value } = validateProfile({ name: 'Iron Farm', ...server, bots: [...bots, 'farmer_1'] })
  assert.equal(error, undefined)
  assert.deepEqual(value.bots, bots)
  assert.equal(value.username, 'Farmer_1')
})

test('rejects invalid usernames in a roster', () => {
  const { error } = validateProfile({ name: 'Bad', ...server, bots: ['Steve', 'bad name!'] })
  assert.match(error, /Invalid username/)
})

test('enforces the per-profile bot cap', () => {
  const bots = Array.from({ length: 21 }, (_, i) => `Bot_${i + 1}`)
  const { error } = validateProfile({ name: 'Too many', ...server, bots })
  assert.match(error, /at most 20 bots/)
})

test('preserves existing roster on partial profile update', () => {
  const existing = { name: 'Main', ...server, bots: ['Steve', 'Alex'], username: 'Steve' }
  const { error, value } = validateProfile({ viewDistance: 3 }, existing)
  assert.equal(error, undefined)
  assert.deepEqual(value.bots, ['Steve', 'Alex'])
  assert.equal(value.viewDistance, 3)
})

test('normalizes legacy stored profiles into roster format', () => {
  const legacy = { id: 'p1', name: 'localhost', host: 'localhost', port: 25565, username: 'ironfarm', auth: 'offline' }
  const normalized = normalizeProfile(legacy)
  assert.deepEqual(normalized.bots, ['ironfarm'])
  assert.equal(normalized.username, 'ironfarm')
})

test('validateUsername enforces character and length rules', () => {
  assert.equal(validateUsername('Steve_01').error, undefined)
  assert.match(validateUsername('ab').error, /3-16/)
  assert.match(validateUsername('a'.repeat(17)).error, /3-16/)
})
