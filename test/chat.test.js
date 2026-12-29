const test = require('node:test')
const assert = require('node:assert/strict')
const { parseMsg } = require('../lib/chat')

test('parses styled chat components with hover and click events', () => {
  const msg = {
    text: '',
    extra: [
      { text: '<', color: 'gray' },
      {
        text: 'Steve',
        color: 'gold',
        bold: true,
        clickEvent: { action: 'suggest_command', value: '/tell Steve ' },
        hoverEvent: { action: 'show_text', value: { text: 'Click to whisper' } }
      },
      { text: '> ', color: 'gray' },
      { text: 'hello ', color: 'white' },
      {
        text: 'world',
        color: '#55ffff',
        italic: true,
        clickEvent: { action: 'open_url', value: 'https://example.com' }
      }
    ]
  }

  const result = parseMsg(msg)
  assert.equal(result.text, '<Steve> hello world')
  assert.equal(result.type, 'chat')
  assert.equal(result.components.length, 5)
  assert.equal(result.components[1].color, 'gold')
  assert.equal(result.components[1].bold, true)
  assert.equal(result.components[1].clickEvent.action, 'suggest_command')
  assert.equal(result.components[1].hoverText, 'Click to whisper')
  assert.equal(result.components[4].color, '#55ffff')
  assert.equal(result.components[4].italic, true)
  assert.equal(result.components[4].clickEvent.action, 'open_url')
})

test('inherits style from parent to extra children', () => {
  const result = parseMsg({ text: 'prefix', color: 'red', extra: [{ text: ' suffix' }] })
  assert.equal(result.text, 'prefix suffix')
  assert.equal(result.components[0].color, 'red')
  assert.equal(result.components[1].color, 'red')
})

test('resolves known translate templates via their with arguments', () => {
  const result = parseMsg({
    translate: 'chat.type.text',
    with: [{ text: 'Alex', color: 'yellow' }, { text: 'hi there' }]
  })
  assert.equal(result.text, '<Alex> hi there')
  assert.equal(result.type, 'chat')
  assert.equal(result.components.length, 4)
  assert.equal(result.components[1].text, 'Alex')
  assert.equal(result.components[1].color, 'yellow')
})

test('detects plain-text player chat and system messages', () => {
  assert.equal(parseMsg({ text: '<Bob> hey' }).type, 'chat')
  assert.equal(parseMsg({ text: 'Bob joined the game' }).type, 'system')
})

test('falls back to toString when component text is empty', () => {
  const msg = { translate: 'multiplayer.player.joined', with: [{ text: 'Bob' }] }
  msg.toString = () => 'Bob joined the game'
  assert.equal(parseMsg(msg).text, 'Bob joined the game')
})
