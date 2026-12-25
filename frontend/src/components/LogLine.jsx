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
  white: '#f1f5f9'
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
  chat: 'text-slate-100',
  system: 'text-amber-300',
  game_info: 'text-cyan-300'
}

const TYPE_TAGS = {
  chat: 'text-sky-300 bg-sky-500/10 border-sky-500/20',
  system: 'text-amber-300 bg-amber-500/10 border-amber-500/20',
  game_info: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/20'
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
    style.color = color
    if (['black', 'dark_blue', 'dark_green', 'dark_aqua', 'dark_red', 'dark_purple', 'dark_gray'].includes(String(part.color).toLowerCase())) {
      style.filter = 'brightness(1.45)'
    }
  }
  if (part.bold) style.fontWeight = '700'
  if (part.italic) style.fontStyle = 'italic'
  const decorations = []
  if (part.underlined) decorations.push('underline')
  if (part.strikethrough) decorations.push('line-through')
  if (decorations.length) style.textDecoration = decorations.join(' ')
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

  if (click?.action === 'open_url' && /^https?:\/\//i.test(click.value)) {
    return (
      <a key={key} href={click.value} target="_blank" rel="noopener noreferrer" style={style}
        className="underline decoration-dotted hover:decoration-solid" title={part.hoverText}>
        {part.text}
      </a>
    )
  }
  if (click && (click.action === 'run_command' || click.action === 'suggest_command') && onCommand) {
    return (
      <button key={key} type="button" onClick={() => onCommand(click.value)}
        style={{ font: 'inherit', ...style }} title={part.hoverText || click.value}
        className="underline decoration-dotted hover:text-white cursor-pointer text-left">
        {part.text}
      </button>
    )
  }
  return <span key={key} style={style} title={part.hoverText}>{part.text}</span>
}

export default function LogLine({ entry, onCommand, showId = false, showType = false, compact = false }) {
  if (!entry) return null
  const time = entry.time || ''
  const message = typeof entry.message === 'string'
    ? entry.message
    : entry.message?.text || JSON.stringify(entry.message)

  const parts = Array.isArray(entry.components) && entry.components.length
    ? entry.components
    : parseLegacy(message)

  return (
    <div className={`${DEFAULT_COLORS[entry.type] || 'text-slate-400'} flex items-baseline gap-2 break-words leading-relaxed`}>
      {!compact && <span className="text-slate-600 font-mono text-[10px] shrink-0 tabular-nums">{time}</span>}
      {compact && <span className="text-slate-700 font-mono text-[10px] shrink-0 tabular-nums">{time}</span>}
      {showId && <span className="text-accent-300/90 bg-accent-500/10 border border-accent-500/20 rounded px-1.5 py-px font-mono text-[10px] shrink-0 max-w-[130px] truncate">{entry.id}</span>}
      {showType && TYPE_TAGS[entry.type] && (
        <span className={`text-[9px] uppercase tracking-wider font-semibold rounded border px-1.5 py-px shrink-0 ${TYPE_TAGS[entry.type]}`}>
          {entry.type === 'game_info' ? 'GAME' : entry.type}
        </span>
      )}
      <span className="min-w-0">{parts.map((part, i) => renderPart(part, i, onCommand))}</span>
    </div>
  )
}
