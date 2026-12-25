// Pure Minecraft chat component parsing for rich log rendering.

const TRANSLATE_TEMPLATES = {
  'chat.type.text': '<%s> %s',
  'chat.type.announcement': '[%s] %s',
  'chat.type.admin': '[%s: %s]',
  'chat.type.emote': '* %s %s'
}

function flattenText(node) {
  if (node == null) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(flattenText).join('')
  let out = node.text ? String(node.text) : ''
  if (Array.isArray(node.extra)) out += node.extra.map(flattenText).join('')
  if (Array.isArray(node.with)) out += node.with.map(flattenText).join('')
  return out
}

function normalizeComponents(node, inherited, out, state) {
  if (node == null) return out
  if (typeof node === 'string' || typeof node === 'number') {
    out.push({ ...inherited, text: String(node) })
    return out
  }
  if (Array.isArray(node)) {
    node.forEach((n) => normalizeComponents(n, inherited, out, state))
    return out
  }

  const style = { ...inherited }
  for (const key of ['color', 'bold', 'italic', 'underlined', 'strikethrough', 'obfuscated']) {
    if (node[key] !== undefined) style[key] = node[key]
  }

  if (node.clickEvent && typeof node.clickEvent === 'object') {
    const action = String(node.clickEvent.action || '')
    const value = String(node.clickEvent.value || '').slice(0, 512)
    if (['open_url', 'run_command', 'suggest_command', 'copy_to_clipboard'].includes(action) && value) {
      style.clickEvent = { action, value }
      state.hasClick = true
    }
  }

  if (node.hoverEvent && typeof node.hoverEvent === 'object') {
    const action = String(node.hoverEvent.action || '')
    const hoverText = flattenText(node.hoverEvent.value)
    if (action === 'show_text' && hoverText) {
      style.hoverText = hoverText.slice(0, 300)
    }
  }

  // Translate nodes (join/leave/chat) carry their content in `with`.
  if (node.translate) {
    const args = Array.isArray(node.with) ? node.with : []
    const template = TRANSLATE_TEMPLATES[node.translate]
    if (template && args.length === template.split('%s').length - 1) {
      let argIndex = 0
      for (const part of template.split(/(\%s)/)) {
        if (part === '%s') normalizeComponents(args[argIndex++], style, out, state)
        else if (part) out.push({ ...style, text: part })
      }
    } else {
      args.forEach((n) => normalizeComponents(n, style, out, state))
      if (!args.length) out.push({ ...style, text: String(node.translate) })
    }
    return out
  }

  if (node.text !== undefined) normalizeComponents(node.text, style, out, state)
  if (Array.isArray(node.extra)) node.extra.forEach((n) => normalizeComponents(n, style, out, state))
  return out
}

function parseMsg(jsonMsg) {
  const state = { hasClick: false }
  const components = normalizeComponents(jsonMsg, {}, [], state)
    .filter((part) => part.text)
    .slice(0, 200)

  let richParts = components
  let text = components.map((c) => c.text).join('')

  // Unknown translate keys (e.g. join/leave messages) are best resolved by
  // mineflayer's own toString(), which uses minecraft-data translations.
  const unknownTranslate = jsonMsg && typeof jsonMsg === 'object' &&
    jsonMsg.translate && !TRANSLATE_TEMPLATES[jsonMsg.translate]

  if ((unknownTranslate || !text.trim()) && typeof jsonMsg?.toString === 'function') {
    text = jsonMsg.toString()
    richParts = []
  }
  text = text.trim()

  let type = state.hasClick ? 'chat' : 'system'
  if (type !== 'chat' && /^<[^>]+>\s+/.test(text)) type = 'chat'

  return { text, type, components: richParts }
}

module.exports = { parseMsg, flattenText, normalizeComponents }
