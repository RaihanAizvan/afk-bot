import { useEffect, useState } from 'react'
import { Zap, Plus, X } from 'lucide-react'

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
        className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400 hover:text-white"
      >
        <Zap size={12} /> Macros ({macros.length}) {open ? '▴' : '▾'}
      </button>

      {open && (
        <div className="mt-2 space-y-2 border border-neutral-800 rounded-md p-2 bg-black/40">
          {macros.length === 0 && (
            <p className="text-[11px] text-neutral-600">No macros yet. Save a command for one-click sending.</p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {macros.map((m) => (
              <span key={m.id} className="inline-flex items-center gap-1 border border-neutral-700 rounded bg-neutral-900 text-[11px]">
                <button
                  type="button"
                  onClick={() => onSend(m.cmd)}
                  disabled={disabled}
                  title={`Send: ${m.cmd}`}
                  className="px-2 py-1 text-neutral-200 hover:text-white disabled:opacity-40"
                >
                  {m.name}
                </button>
                <button
                  type="button"
                  onClick={() => removeMacro(m.id)}
                  title={`Delete macro ${m.name}`}
                  className="pr-1.5 text-neutral-600 hover:text-red-400"
                >
                  <X size={10} />
                </button>
              </span>
            ))}
          </div>

          <form onSubmit={addMacro} className="flex gap-1.5">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Label"
              maxLength={24}
              className="w-24 bg-black border border-neutral-800 rounded px-2 py-1 text-[11px] outline-none focus:border-neutral-500"
            />
            <input
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              placeholder="Command or message"
              maxLength={256}
              className="flex-1 min-w-0 bg-black border border-neutral-800 rounded px-2 py-1 text-[11px] outline-none focus:border-neutral-500"
            />
            <button
              type="submit"
              disabled={!name.trim() || !cmd.trim()}
              className="px-2 bg-white text-black rounded text-[11px] font-semibold disabled:opacity-40 inline-flex items-center gap-1"
            >
              <Plus size={11} /> Add
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
