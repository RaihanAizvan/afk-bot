import { useEffect, useState } from 'react'
import { Zap, Plus, X, ChevronDown } from 'lucide-react'

const STORAGE_KEY = 'afk-bot:macros'

function loadMacros() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export default function MacroBar({ onSend, disabled }) {
  const [macros, setMacros] = useState(loadMacros)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [cmd, setCmd] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(macros))
    } catch {
      // storage unavailable
    }
  }, [macros])

  const addMacro = (e) => {
    e.preventDefault()
    const label = name.trim()
    const command = cmd.trim()
    if (!label || !command) return
    setMacros((prev) => [...prev.slice(-19), { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name: label, cmd: command }])
    setName('')
    setCmd('')
  }

  const removeMacro = (id) => {
    setMacros((prev) => prev.filter((m) => m.id !== id))
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-200 transition-colors"
      >
        <Zap size={12} className="text-amber-400/80" />
        Macros
        <span className="font-mono text-slate-600">{macros.length}</span>
        <ChevronDown size={11} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {!open && macros.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {macros.slice(0, 6).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSend(m.cmd)}
              disabled={disabled}
              title={`Send: ${m.cmd}`}
              className="btn btn-ghost px-2.5 py-1 text-[10px] font-medium text-slate-300"
            >
              {m.name}
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="mt-2 panel-inset p-3 space-y-2.5 animate-fade-up">
          {macros.length === 0 && (
            <p className="text-[11px] text-slate-600">No macros saved. Add a label and a command for one-click sending.</p>
          )}
          {macros.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {macros.map((m) => (
                <span key={m.id} className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] text-[11px]">
                  <button
                    type="button"
                    onClick={() => onSend(m.cmd)}
                    disabled={disabled}
                    title={`Send: ${m.cmd}`}
                    className="px-2.5 py-1 text-slate-200 hover:text-white disabled:opacity-40"
                  >
                    {m.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeMacro(m.id)}
                    title={`Delete macro ${m.name}`}
                    className="pr-2 text-slate-600 hover:text-rose-400"
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <form onSubmit={addMacro} className="flex gap-1.5">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Label"
              maxLength={24}
              className="field w-24 px-2 py-1.5 text-[11px]"
            />
            <input
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              placeholder="Command or message"
              maxLength={256}
              className="field flex-1 min-w-0 px-2 py-1.5 text-[11px]"
            />
            <button type="submit" disabled={!name.trim() || !cmd.trim()} className="btn btn-primary px-2.5 py-1.5 text-[11px]">
              <Plus size={11} /> Add
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
