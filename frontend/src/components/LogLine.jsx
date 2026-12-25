const MC_COLORS = {
  black: '#000000',
  dark_blue: '#0000aa',
  dark_green: '#00aa00',
  dark_aqua: '#00aaaa',
  dark_red: '#aa0000',
  dark_purple: '#aa00aa',
  gold: '#ffaa00',
  gray: '#aaaaaa',
  dark_gray: '#555555',
  blue: '#5555ff',
  green: '#55ff55',
  aqua: '#55ffff',
  red: '#ff5555',
  light_purple: '#ff55ff',
  yellow: '#ffff55',
  white: '#ffffff'
}

const LEGACY_CODES = {
  '0': 'black', '1': 'dark_blue', '2': 'dark_green', '3': 'dark_aqua',
  '4': 'dark_red', '5': 'dark_purple', '6': 'gold', '7': 'gray',
  '8': 'dark_gray', '9': 'blue', 'a': 'green', 'b': 'aqua',
  'c': 'red', 'd': 'light_purple', 'e': 'yellow', 'f': 'white',
  k: 'obfuscated', l: 'bold', m: 'strikethrough', n: 'underlined', o: 'italic',
  r: 'reset'
}

const DEFAULT_COLORS = {
  chat: 'text-neutral-100',
  system: 'text-amber-300',
  game_info: 'text-cyan-300'
}

function resolveColor(color) {
  if (!color) return undefined
  if (/^#[0-9a-fA-F]{6}$/.test(color)) return color
  return MC_COLORS[String(color).toLowerCase()]
}

function styleFor(part) {
  const style = {}
  const color = resolveColor(part.color)
  if (color) {
    // dark colors need a slight lighten on black backgrounds for readability
    style.color = color
    if (['black', 'dark_blue', 'dark_green', 'dark_aqua', 'dark_red', 'dark_purple', 'dark_gray'].includes(String(part.color).toLowerCase())) {
      style.filter = 'brightness(1.45)'
    }
  }
  if (part.bold) style.fontWeight = 'bold'
  if (part.italic) style.fontStyle = 'italic'
  if (part.underlined) style.textDecoration = 'underline'
  if (part.strikethrough) style.textDecoration = (style.textDecoration ? `${style.textDecoration} line-through` : 'line-through')
  if (part.obfuscated) style.filter = `${style.filter || ''} blur(1px)`.trim()
  return style
}

function parseLegacy(text) {
  const parts = []
  let current = { text: '' }
  const chars = String(text)
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === '§' && i + 1 < chars.length && LEGACY_CODES[chars[i + 1].toLowerCase()]) {
      if (current.text) parts.push(current)
      const code = LEGACY_CODES[chars[i + 1].toLowerCase()]
      if (code === 'reset') current = { text: '' }
      else if (['bold', 'italic', 'underlined', 'strikethrough', 'obfuscated'].includes(code)) {
        current = { ...current, [code]: true }
      } else {
        current = { text: '', color: code }
      }
      i++
      continue
    }
    current.text += chars[i]
  }
  if (current.text) parts.push(current)
  return parts.length ? parts : [{ text }]
}

function renderPart(part, index, onCommand) {
  const style = styleFor(part)
  const click = part.clickEvent
  const key = `${index}-${part.text}`

  let content = part.text
  if (click?.action === 'open_url' && /^https?:\/\//i.test(click.value)) {
    return (
      <a key={key} href={click.value} target="_blank" rel="noopener noreferrer" style={style}
        className="underline decoration-dotted hover:decoration-solid" title={part.hoverText}>
        {content}
      </a>
    )
  }
  if (click && (click.action === 'run_command' || click.action === 'suggest_command') && onCommand) {
    return (
      <button key={key} type="button" onClick={() => onCommand(click.value)}
        style={{ font: 'inherit', ...style }} title={part.hoverText || click.value}
        className="underline decoration-dotted hover:text-white cursor-pointer text-left">
        {content}
      </button>
    )
  }
  return <span key={key} style={style} title={part.hoverText}>{content}</span>
}

export default function LogLine({ entry, onCommand, showId = false, compact = false }) {
  if (!entry) return null
  const time = entry.time || ''
  const message = typeof entry.message === 'string'
    ? entry.message
    : entry.message?.text || JSON.stringify(entry.message)

  const parts = Array.isArray(entry.components) && entry.components.length
    ? entry.components
    : parseLegacy(message)

  return (
    <div className={`${DEFAULT_COLORS[entry.type] || 'text-neutral-400'} break-words`}>
      {!compact && <span className="text-neutral-600 mr-2">[{time}]</span>}
      {showId && <span className="text-blue-400 mr-2">[{entry.id}]</span>}
      {parts.map((part, i) => renderPart(part, i, onCommand))}
    </div>
  )
}
