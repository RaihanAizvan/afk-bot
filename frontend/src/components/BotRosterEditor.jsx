import { useState } from 'react'
import { Plus, X, Users, Wand2, ClipboardPaste } from 'lucide-react'

const USERNAME_RE = /^[a-zA-Z0-9_]+$/
const MAX_ROSTER = 20

function checkName(name) {
  if (!USERNAME_RE.test(name)) return 'Only letters, numbers, and underscores are allowed'
  if (name.length < 3 || name.length > 16) return 'Must be 3-16 characters'
  return ''
}

export default function BotRosterEditor({ bots, onChange }) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [genBase, setGenBase] = useState('Bot')
  const [genCount, setGenCount] = useState(10)

  const addNames = (incoming) => {
    setError('')
    const seen = new Set(bots.map((b) => b.toLowerCase()))
    const next = [...bots]
    let invalid = ''

    for (const raw of incoming) {
      const name = String(raw || '').trim()
      if (!name) continue
      const err = checkName(name)
      if (err) { invalid = `"${name}": ${err}`; continue }
      if (seen.has(name.toLowerCase())) continue
      if (next.length >= MAX_ROSTER) { invalid = `Maximum ${MAX_ROSTER} bots per profile`; break }
      seen.add(name.toLowerCase())
      next.push(name)
    }

    onChange(next)
    if (invalid) setError(invalid)
  }

  const addOne = (e) => {
    e.preventDefault()
    if (!draft.trim()) return
    addNames([draft])
    setDraft('')
  }

  const remove = (name) => {
    onChange(bots.filter((b) => b !== name))
    setError('')
  }

  const applyBulk = () => {
    addNames(bulkText.split(/[\s,;]+/))
    setBulkText('')
    setBulkOpen(false)
  }

  const generateRange = () => {
    const base = genBase.trim()
    const err = checkName(base)
    if (err) return setError(`Base name: ${err}`)
    const count = Math.max(1, Math.min(MAX_ROSTER - bots.length, Number(genCount) || 1))
    const suffixLen = String(count).length
    const prefix = base.slice(0, Math.max(1, 16 - suffixLen - 1))
    addNames(Array.from({ length: count }, (_, i) => `${prefix}_${i + 1}`))
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Bot Usernames</label>
        <span className="text-[10px] font-mono text-slate-600">{bots.length}/{MAX_ROSTER}</span>
      </div>

      <div className="panel-inset p-3 space-y-3">
        {/* Chips */}
        {bots.length === 0 ? (
          <p className="text-[11px] text-slate-600 text-center py-2">Add one or more usernames to deploy together.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
            {bots.map((name, i) => (
              <span key={`${name}-${i}`} className="inline-flex items-center gap-1.5 rounded-lg border border-accent-500/25 bg-accent-500/10 px-2.5 py-1 text-[11px] font-mono text-accent-200">
                <span className="text-[9px] text-accent-400/70">{i + 1}</span>
                {name}
                <button type="button" onClick={() => remove(name)} className="text-accent-300/60 hover:text-rose-300" aria-label={`Remove ${name}`}>
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Add single */}
        <form onSubmit={addOne} className="flex gap-1.5">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add username (e.g. Farmer_1)"
            maxLength={16}
            className="field flex-1 min-w-0 px-2.5 py-1.5 text-[12px] font-mono"
          />
          <button type="submit" disabled={!draft.trim() || bots.length >= MAX_ROSTER} className="btn btn-primary px-2.5 py-1.5 text-[11px]">
            <Plus size={12} /> Add
          </button>
        </form>

        {/* Bulk helpers */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.05]">
          <button type="button" onClick={() => setBulkOpen((v) => !v)} className="inline-flex items-center gap-1.5 text-[10px] text-slate-500 hover:text-slate-200">
            <ClipboardPaste size={11} /> Paste many / Generate
          </button>
          <span className="inline-flex items-center gap-1 text-[10px] text-slate-600"><Users size={11} /> One-click deploy</span>
        </div>

        {bulkOpen && (
          <div className="space-y-2.5 pt-1 animate-fade-up">
            <textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={3}
              placeholder="Paste usernames separated by commas, spaces, or newlines..."
              className="field px-2.5 py-2 text-[11px] font-mono resize-y"
            />
            <button type="button" onClick={applyBulk} disabled={!bulkText.trim()} className="btn btn-ghost w-full py-1.5 text-[11px]">
              Add pasted usernames
            </button>

            <div className="flex items-end gap-2 pt-2 border-t border-white/[0.05]">
              <div className="flex-1 min-w-0 space-y-1">
                <label className="text-[9px] uppercase tracking-wider text-slate-600">Base name</label>
                <input value={genBase} onChange={(e) => setGenBase(e.target.value)} maxLength={16} className="field px-2 py-1.5 text-[11px] font-mono" />
              </div>
              <div className="w-16 space-y-1">
                <label className="text-[9px] uppercase tracking-wider text-slate-600">Count</label>
                <input type="number" min="1" max={MAX_ROSTER - bots.length} value={genCount} onChange={(e) => setGenCount(Number(e.target.value))} className="field px-2 py-1.5 text-[11px] font-mono text-center" />
              </div>
              <button type="button" onClick={generateRange} className="btn btn-ghost px-2.5 py-1.5 text-[11px]">
                <Wand2 size={11} /> Generate
              </button>
            </div>
            <p className="text-[10px] text-slate-600">Generates Base_1 … Base_N (e.g. 10 bots in one click).</p>
          </div>
        )}

        {error && <p className="text-[11px] text-rose-300">{error}</p>}
      </div>
    </div>
  )
}
