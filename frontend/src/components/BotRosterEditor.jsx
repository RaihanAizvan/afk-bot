import { useEffect, useRef, useState } from 'react'
import { Plus, X, Users, Wand2, ClipboardPaste, Bot } from 'lucide-react'
import { MAX_ROSTER, checkUsername, suggestName } from '../utils/roster'

export default function BotRosterEditor({ bots, onChange }) {
  const [error, setError] = useState('')
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [genBase, setGenBase] = useState('Bot')
  const [genCount, setGenCount] = useState(5)
  const pendingFocusRef = useRef(null)
  const inputRefs = useRef([])

  useEffect(() => {
    const index = pendingFocusRef.current
    if (index === null) return
    pendingFocusRef.current = null
    const el = inputRefs.current[index]
    if (el) {
      el.focus()
      el.select()
    }
  }, [bots.length])

  const seen = new Set()
  const rowIssues = bots.map((name) => {
    const trimmed = String(name || '').trim()
    const key = trimmed.toLowerCase()
    let issue = checkUsername(trimmed)
    if (!issue && seen.has(key)) issue = 'Duplicate name'
    if (trimmed) seen.add(key)
    return issue
  })
  const firstIssue = rowIssues.find(Boolean)

  const updateAt = (index, value) => {
    onChange(bots.map((b, i) => (i === index ? value : b)))
    setError('')
  }

  const removeAt = (index) => {
    onChange(bots.filter((_, i) => i !== index))
    setError('')
  }

  const addBot = () => {
    if (bots.length >= MAX_ROSTER) return setError(`Maximum ${MAX_ROSTER} instances per cluster.`)
    setError('')
    pendingFocusRef.current = bots.length
    onChange([...bots, suggestName(bots)])
  }

  const addNames = (incoming) => {
    setError('')
    const taken = new Set(bots.map((b) => String(b || '').trim().toLowerCase()))
    const next = [...bots]
    let invalid = ''

    for (const raw of incoming) {
      const name = String(raw || '').trim()
      if (!name) continue
      const err = checkUsername(name)
      if (err) { invalid = `"${name}": ${err}`; continue }
      if (taken.has(name.toLowerCase())) continue
      if (next.length >= MAX_ROSTER) { invalid = `Maximum ${MAX_ROSTER} instances per cluster`; break }
      taken.add(name.toLowerCase())
      next.push(name)
    }

    onChange(next)
    if (invalid) setError(invalid)
  }

  const applyBulk = () => {
    addNames(bulkText.split(/[\s,;]+/))
    setBulkText('')
    setBulkOpen(false)
  }

  const generateRange = () => {
    const base = genBase.trim()
    const err = checkUsername(base)
    if (err) return setError(`Base name: ${err}`)
    const count = Math.max(1, Math.min(MAX_ROSTER - bots.length, Number(genCount) || 1))
    const suffixLen = String(count).length
    const prefix = base.slice(0, Math.max(1, 16 - suffixLen - 1))
    addNames(Array.from({ length: count }, (_, i) => `${prefix}_${i + 1}`))
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Bot Instances</label>
          <p className="text-[10px] text-slate-600 mt-0.5">Click Add Bot for each instance and give it a custom name.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-mono text-slate-600">{bots.length}/{MAX_ROSTER}</span>
          <button
            type="button"
            onClick={addBot}
            disabled={bots.length >= MAX_ROSTER}
            className="btn btn-primary px-2.5 py-1.5 text-[11px]"
          >
            <Plus size={12} strokeWidth={2.6} /> Add Bot
          </button>
        </div>
      </div>

      <div className="panel-inset p-3 space-y-3">
        {bots.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-4 text-center gap-2">
            <Bot size={20} className="text-slate-600" />
            <p className="text-[11px] text-slate-600">No instances yet — click <strong className="text-slate-400">Add Bot</strong> to create your first one.</p>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
            {bots.map((name, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-accent-500/10 border border-accent-500/20 text-accent-400 font-mono text-[10px] flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <input
                    ref={(el) => { inputRefs.current[i] = el }}
                    value={name}
                    onChange={(e) => updateAt(i, e.target.value)}
                    placeholder="Custom bot name (e.g. IronFarmer_1)"
                    maxLength={16}
                    aria-label={`Instance ${i + 1} name`}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    className={`field px-2.5 py-1.5 text-[12px] font-mono ${
                      rowIssues[i] ? '!border-rose-500/50 !focus:shadow-[0_0_0_3px_rgba(244,63,94,0.14)]' : ''
                    }`}
                  />
                  {rowIssues[i] && <p className="text-[10px] text-rose-400 mt-0.5 ml-0.5">{rowIssues[i]}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => removeAt(i)}
                  title={`Remove instance ${i + 1}`}
                  aria-label={`Remove instance ${i + 1}`}
                  className="btn btn-ghost px-2 py-1.5 text-slate-600 hover:text-rose-400 shrink-0"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Bulk helpers */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.05]">
          <button
            type="button"
            onClick={() => setBulkOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[10px] text-slate-500 hover:text-slate-200"
          >
            <ClipboardPaste size={11} /> Paste many / Generate
          </button>
          <span className="inline-flex items-center gap-1 text-[10px] text-slate-600"><Users size={11} /> One-click cluster</span>
        </div>

        {bulkOpen && (
          <div className="space-y-2.5 pt-1 animate-fade-up">
            <textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={3}
              placeholder="Paste custom names separated by commas, spaces, or newlines..."
              className="field px-2.5 py-2 text-[11px] font-mono resize-y"
            />
            <button type="button" onClick={applyBulk} disabled={!bulkText.trim()} className="btn btn-ghost w-full py-1.5 text-[11px]">
              Add pasted instances
            </button>

            <div className="flex items-end gap-2 pt-2 border-t border-white/[0.05]">
              <div className="flex-1 min-w-0 space-y-1">
                <label className="text-[9px] uppercase tracking-wider text-slate-600">Base name</label>
                <input value={genBase} onChange={(e) => setGenBase(e.target.value)} maxLength={16} className="field px-2 py-1.5 text-[11px] font-mono" />
              </div>
              <div className="w-16 space-y-1">
                <label className="text-[9px] uppercase tracking-wider text-slate-600">Count</label>
                <input
                  type="number"
                  min="1"
                  max={Math.max(1, MAX_ROSTER - bots.length)}
                  value={genCount}
                  onChange={(e) => setGenCount(Number(e.target.value))}
                  className="field px-2 py-1.5 text-[11px] font-mono text-center"
                />
              </div>
              <button type="button" onClick={generateRange} className="btn btn-ghost px-2.5 py-1.5 text-[11px]">
                <Wand2 size={11} /> Generate
              </button>
            </div>
            <p className="text-[10px] text-slate-600">Generates editable rows Base_1 … Base_N — rename each one however you like.</p>
          </div>
        )}

        {(error || firstIssue) && <p className="text-[11px] text-rose-300">{error || firstIssue}</p>}
      </div>
    </div>
  )
}
