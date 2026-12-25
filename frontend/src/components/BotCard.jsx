import { useEffect, useRef, useState } from 'react'
import { Heart, Drumstick, MapPin, Send, Square, RotateCcw, Copy, Terminal, ChevronDown, Server, AlertTriangle } from 'lucide-react'
import { api, errorMessage } from '../services/api'
import socket from '../services/socket'
import LogLine from './LogLine'
import MacroBar from './MacroBar'
import { useToast } from './toastContext'

const STATUS = {
  online: { label: 'Online', dot: 'bg-emerald-400 status-pulse', pill: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25' },
  connecting: { label: 'Connecting', dot: 'bg-amber-400 animate-pulse', pill: 'text-amber-300 bg-amber-500/10 border-amber-500/25' },
  offline: { label: 'Offline', dot: 'bg-slate-500', pill: 'text-slate-400 bg-slate-500/10 border-slate-500/25' },
  error: { label: 'Error', dot: 'bg-rose-400', pill: 'text-rose-300 bg-rose-500/10 border-rose-500/25' }
}

const historyKey = (id) => `afk-bot:history:${id}`

function loadHistory(id) {
  try {
    const value = JSON.parse(localStorage.getItem(historyKey(id)))
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function saveHistory(id, list) {
  try {
    localStorage.setItem(historyKey(id), JSON.stringify(list))
  } catch {
    // storage unavailable
  }
}

function VitalBar({ icon: Icon, value, max, color, label }) {
  const pct = Math.max(0, Math.min(100, ((value ?? max) / max) * 100))
  return (
    <div className="flex items-center gap-2 min-w-0">
      {Icon && <Icon size={13} className={`${color} shrink-0`} />}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between text-[10px] mb-1">
          <span className="text-slate-500 uppercase tracking-wider font-semibold">{label}</span>
          <span className="font-mono text-slate-300 tabular-nums">{value ?? max}/{max}</span>
        </div>
        <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-300 ${color.replace('text-', 'bg-')}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  )
}

export default function BotCard({ bot }) {
  const [logs, setLogs] = useState([])
  const [input, setInput] = useState('')
  const [history, setHistory] = useState(() => loadHistory(bot.id))
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [sending, setSending] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [restarting, setRestarting] = useState(false)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(true)
  const inputRef = useRef(null)
  const logRef = useRef(null)
  const toast = useToast()

  useEffect(() => {
    if (!expanded) return
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [logs, expanded])

  useEffect(() => {
    const handler = (data) => {
      if (!data) return
      setLogs((prev) => [...prev.slice(-99), data])
    }

    socket.on(`log:${bot.id}`, handler)

    api.getBotLogs(bot.id).then((res) => {
      const fetched = Array.isArray(res.data) ? res.data : []
      const last = fetched[fetched.length - 1]
      setLogs((prev) => {
        const extra = prev.filter((l) => !last || l.time !== last.time || l.message !== last.message)
        return [...fetched, ...extra].slice(-100)
      })
    }).catch(() => {})

    setHistory(loadHistory(bot.id))
    setHistoryIndex(-1)
    setError('')

    return () => socket.off(`log:${bot.id}`, handler)
  }, [bot.id])

  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text)
      toast(`${label} copied`, 'info', 2000)
    } catch {
      toast('Clipboard unavailable', 'error', 2500)
    }
  }

  const sendCommand = async (e, overrideCmd) => {
    e?.preventDefault?.()
    const cmd = (overrideCmd ?? input).trim()
    if (!cmd || sending) return
    setSending(true)
    setError('')
    try {
      await api.command(bot.id, cmd)
      setInput('')
      const next = [...history.slice(-49), cmd]
      setHistory(next)
      setHistoryIndex(-1)
      saveHistory(bot.id, next)
    } catch (err) {
      const msg = errorMessage(err, 'Failed to send command')
      setError(msg)
      toast(msg, 'error')
    } finally {
      setSending(false)
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowUp' && history.length) {
      e.preventDefault()
      const next = Math.min(historyIndex + 1, history.length - 1)
      setHistoryIndex(next)
      setInput(history[history.length - 1 - next])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = historyIndex - 1
      setHistoryIndex(next)
      setInput(next < 0 ? '' : history[history.length - 1 - next])
    }
  }

  const stopBot = async () => {
    if (stopping) return
    setStopping(true)
    setError('')
    try {
      await api.stop(bot.id)
      toast(`${bot.username} stopped`, 'success')
    } catch (err) {
      const msg = errorMessage(err, 'Failed to stop bot')
      setError(msg)
      toast(msg, 'error')
    } finally {
      setStopping(false)
    }
  }

  const restartBot = async () => {
    if (restarting) return
    setRestarting(true)
    setError('')
    try {
      await api.restart(bot.id)
      setLogs([])
      toast(`${bot.username} restarting...`, 'info')
    } catch (err) {
      const msg = errorMessage(err, 'Failed to restart bot')
      setError(msg)
      toast(msg, 'error')
    } finally {
      setRestarting(false)
    }
  }

  const status = STATUS[bot.status] || STATUS.offline
  const pos = bot.pos || { x: 0, y: 0, z: 0 }
  const isOnline = bot.status === 'online'

  return (
    <div className="panel overflow-hidden animate-fade-up">
      {/* Top accent line */}
      <div className={`h-[2px] w-full ${isOnline ? 'bg-gradient-to-r from-emerald-500/70 via-emerald-400/20 to-transparent' : bot.status === 'error' ? 'bg-gradient-to-r from-rose-500/70 to-transparent' : 'bg-gradient-to-r from-accent-500/60 to-transparent'}`} />

      <div className="p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 border ${
              isOnline
                ? 'bg-gradient-to-br from-emerald-500/20 to-accent-500/20 border-emerald-500/30 text-emerald-200'
                : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
            }`}>
              {bot.username?.slice(0, 1).toUpperCase() || 'B'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-[15px] font-semibold text-white tracking-tight truncate">{bot.username}</h4>
                <span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${status.pill}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                  {status.label}
                </span>
                {bot.version && <span className="text-[10px] font-mono text-slate-500 bg-white/[0.04] border border-white/[0.06] rounded px-1.5 py-0.5">MC {bot.version}</span>}
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500 min-w-0">
                <Server size={11} className="shrink-0 text-slate-600" />
                <span className="font-mono truncate">{bot.host}:{bot.port || 25565}</span>
                <button onClick={() => copy(bot.id, 'Bot ID')} title={`Copy ID: ${bot.id}`} className="text-slate-600 hover:text-accent-400 shrink-0">
                  <Copy size={11} />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button onClick={restartBot} disabled={restarting} title="Restart bot" className="btn btn-ghost px-2.5 py-1.5 text-[11px]">
              <RotateCcw size={13} className={restarting ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">{restarting ? 'Restarting' : 'Restart'}</span>
            </button>
            <button onClick={stopBot} disabled={stopping} title="Stop bot" className="btn btn-danger px-2.5 py-1.5 text-[11px]">
              <Square size={12} />
              <span className="hidden sm:inline">{stopping ? 'Stopping' : 'Stop'}</span>
            </button>
          </div>
        </div>

        {/* Vitals */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-4 border-t border-white/[0.05]">
          <VitalBar icon={Heart} label="Health" value={bot.health ?? 20} max={20} color="text-rose-400" />
          <VitalBar icon={Drumstick} label="Hunger" value={bot.food ?? 20} max={20} color="text-amber-400" />
          <div className="panel-inset px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin size={13} className="text-sky-400 shrink-0" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Pos</span>
            </div>
            <button
              onClick={() => copy(`${pos.x}, ${pos.y}, ${pos.z}`, 'Coordinates')}
              title="Copy coordinates"
              className="font-mono text-[11px] text-slate-300 hover:text-white tabular-nums truncate inline-flex items-center gap-1.5"
            >
              {pos.x}, {pos.y}, {pos.z} <Copy size={10} className="text-slate-600" />
            </button>
          </div>
        </div>

        {/* Console */}
        <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#05070d] overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06] bg-white/[0.015]">
            <button onClick={() => setExpanded((v) => !v)} className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 hover:text-slate-200">
              <Terminal size={12} className="text-accent-400" /> Session Log
              <span className="font-mono text-slate-600 normal-case tracking-normal">({logs.length})</span>
              <ChevronDown size={11} className={`transition-transform ${expanded ? '' : '-rotate-90'}`} />
            </button>
            {logs.length > 0 && (
              <button onClick={() => setLogs([])} className="text-[10px] text-slate-600 hover:text-slate-300">Clear</button>
            )}
          </div>

          {expanded && (
            <>
              <div ref={logRef} className="h-44 overflow-y-auto p-3 font-mono text-[11px] space-y-1.5">
                {logs.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-600 text-[11px]">
                    Waiting for activity from {bot.username}...
                  </div>
                ) : (
                  logs.map((log, i) => (
                    <LogLine
                      key={`${log.time}-${i}`}
                      entry={log}
                      compact
                      onCommand={(cmd) => { setInput(cmd); inputRef.current?.focus() }}
                    />
                  ))
                )}
              </div>

              <form onSubmit={(e) => sendCommand(e)} className="flex border-t border-white/[0.06] bg-black/40">
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder={isOnline ? 'Send chat or command...   ↑↓ history' : 'Bot is offline — reconnecting or stopped'}
                  disabled={!isOnline || sending}
                  className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-[12px] font-mono text-slate-100 outline-none placeholder:text-slate-600 disabled:opacity-50"
                  maxLength={256}
                />
                <button
                  type="submit"
                  disabled={!isOnline || sending || !input.trim()}
                  className="btn btn-primary rounded-none px-4 text-[11px] uppercase tracking-wider"
                >
                  <Send size={12} /> Send
                </button>
              </form>
            </>
          )}
        </div>

        <MacroBar onSend={(cmd) => sendCommand(null, cmd)} disabled={!isOnline || sending} />

        {error && (
          <p className="mt-3 flex items-center gap-2 text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
            <AlertTriangle size={13} className="shrink-0" /> {error}
          </p>
        )}
      </div>
    </div>
  )
}
