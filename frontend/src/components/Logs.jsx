import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Search, Trash2, Pause, Play, Radio, Terminal } from 'lucide-react'
import socket from '../services/socket'
import LogLine from './LogLine'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'chat', label: 'Chat' },
  { id: 'system', label: 'System' },
  { id: 'game_info', label: 'Game' }
]

export default function Logs({ initialLogs = [], className = '', title = 'Event Stream' }) {
  const [logs, setLogs] = useState(initialLogs)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [autoScroll, setAutoScroll] = useState(true)
  const scrollerRef = useRef(null)

  useEffect(() => {
    const handler = (data) => {
      if (!data) return
      setLogs((prev) => [...prev.slice(-299), data])
    }
    socket.on('log', handler)
    return () => socket.off('log', handler)
  }, [])

  useEffect(() => {
    if (!autoScroll) return
    const el = scrollerRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [logs, autoScroll, filter, query])

  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => logs.filter((l) => {
    if (filter !== 'all' && l.type !== filter) return false
    if (!q) return true
    const text = typeof l.message === 'string' ? l.message : JSON.stringify(l.message)
    return text.toLowerCase().includes(q) || String(l.id || '').toLowerCase().includes(q)
  }), [logs, filter, q])

  const exportLogs = () => {
    const lines = filtered.map((l) => {
      const msg = typeof l.message === 'string' ? l.message : JSON.stringify(l.message)
      return `[${l.time || ''}] [${l.id || ''}] [${l.type || ''}] ${msg}`
    })
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `afk-bot-events-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className={`panel flex flex-col overflow-hidden ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-hairline bg-white/[0.015]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="rounded-lg bg-white/[0.04] border border-white/[0.06] p-1.5">
            <Terminal size={14} className="text-accent-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold text-white tracking-tight">{title}</h3>
            <p className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
              <Radio size={10} className="text-emerald-400" /> Live across all bots
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setAutoScroll((v) => !v)}
            title={autoScroll ? 'Auto-scroll on' : 'Auto-scroll paused'}
            className={`btn px-2 py-1.5 text-[11px] ${autoScroll ? 'text-emerald-400 border border-emerald-500/25 bg-emerald-500/10' : 'btn-ghost'}`}
          >
            {autoScroll ? <Pause size={11} /> : <Play size={11} />}
            <span className="hidden sm:inline">{autoScroll ? 'Following' : 'Paused'}</span>
          </button>
          <button onClick={exportLogs} title="Export visible events" className="btn btn-ghost px-2 py-1.5 text-[11px]">
            <Download size={11} />
          </button>
          <button onClick={() => setLogs([])} title="Clear view" className="btn btn-ghost px-2 py-1.5 text-[11px]">
            <Trash2 size={11} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="px-4 py-2.5 border-b border-hairline flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[150px]">
          <Search size={12} className="absolute left-2.5 top-2.5 text-slate-600" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search messages, bots..."
            className="field py-1.5 pl-8 pr-3 text-[11px] font-mono"
          />
        </div>
        <div className="flex items-center gap-1 bg-black/40 border border-white/[0.06] rounded-lg p-0.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                filter === f.id ? 'bg-accent-500/20 text-accent-300' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stream */}
      <div ref={scrollerRef} className="flex-1 overflow-y-auto bg-[#05070d] p-3 font-mono text-[11px] space-y-1.5">
        {filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-600">
            <Terminal size={22} className="opacity-40" />
            <span className="text-[11px]">No matching events</span>
          </div>
        ) : (
          filtered.map((log, i) => (
            <LogLine key={`${log.id}-${log.time}-${i}`} entry={log} showId showType />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-hairline flex items-center justify-between text-[10px] text-slate-600 font-mono">
        <span>{filtered.length} / {logs.length} events</span>
        <span>Buffered up to 300 in view</span>
      </div>
    </div>
  )
}
