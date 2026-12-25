import { useEffect, useRef, useState } from 'react'
import { Download, Search } from 'lucide-react'
import socket from '../services/socket'
import LogLine from './LogLine'

export default function Logs({ initialLogs = [] }) {
  const [logs, setLogs] = useState(initialLogs)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [autoScroll, setAutoScroll] = useState(true)
  const scrollerRef = useRef(null)

  useEffect(() => {
    const handler = (data) => {
      if (!data) return
      setLogs((prev) => [...prev.slice(-199), data])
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
  const filtered = logs.filter((l) => {
    if (filter !== 'all' && l.type !== filter) return false
    if (!q) return true
    const text = typeof l.message === 'string' ? l.message : JSON.stringify(l.message)
    return text.toLowerCase().includes(q) || String(l.id || '').toLowerCase().includes(q)
  })

  const exportLogs = () => {
    const lines = filtered.map((l) => {
      const msg = typeof l.message === 'string' ? l.message : JSON.stringify(l.message)
      return `[${l.time || ''}] [${l.id || ''}] [${l.type || ''}] ${msg}`
    })
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `afk-bot-logs-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="bg-black border border-neutral-800 rounded-lg overflow-hidden flex flex-col h-[420px]">
      <div className="p-3 border-b border-neutral-800 bg-neutral-900/20 flex justify-between items-center gap-3">
        <div>
          <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Realtime Stream</span>
          <p className="text-[10px] text-neutral-600 mt-0.5">All bot events</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAutoScroll((v) => !v)}
            className={`text-[11px] px-2 py-1 rounded border ${autoScroll ? 'border-emerald-500/30 text-emerald-400' : 'border-neutral-700 text-neutral-400'}`}
            title="Toggle auto-scroll"
          >
            {autoScroll ? 'Auto' : 'Paused'}
          </button>
          <button
            onClick={exportLogs}
            title="Export visible logs"
            className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded border border-neutral-700 text-neutral-300 hover:text-white"
          >
            <Download size={11} /> Export
          </button>
        </div>
      </div>

      <div className="px-3 py-2 border-b border-neutral-800 flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Search size={12} className="absolute left-2 top-2 text-neutral-600" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search logs..."
            className="w-full bg-black border border-neutral-800 rounded pl-7 pr-2 py-1 text-[11px] outline-none focus:border-neutral-500"
          />
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="bg-black border border-neutral-800 text-[11px] text-neutral-300 rounded px-2 py-1 outline-none"
        >
          <option value="all">All</option>
          <option value="chat">Chat</option>
          <option value="system">System</option>
          <option value="game_info">Game</option>
        </select>
      </div>

      <div ref={scrollerRef} className="bg-black p-3 overflow-y-auto font-mono text-xs flex-1 space-y-1">
        {filtered.length === 0 ? (
          <div className="h-full flex items-center justify-center text-neutral-600">
            No matching events.
          </div>
        ) : (
          filtered.map((log, i) => (
            <LogLine key={`${log.id}-${log.time}-${i}`} entry={log} showId />
          ))
        )}
      </div>
    </div>
  )
}
