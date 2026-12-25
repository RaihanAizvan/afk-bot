import { useEffect, useRef, useState } from 'react'
import { Heart, Drumstick, MapPin, Send, Square, RotateCcw } from 'lucide-react'
import { api, errorMessage } from '../services/api'
import socket from '../services/socket'
import LogLine from './LogLine'
import MacroBar from './MacroBar'

const statusStyles = {
  online: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  connecting: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  offline: 'bg-neutral-500/15 text-neutral-400 border-neutral-500/30',
  error: 'bg-red-500/15 text-red-400 border-red-500/30'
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

export default function BotCard({ bot }) {
  const [logs, setLogs] = useState([])
  const [input, setInput] = useState('')
  const [history, setHistory] = useState(() => loadHistory(bot.id))
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [sending, setSending] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [restarting, setRestarting] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)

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

    return () => socket.off(`log:${bot.id}`, handler)
  }, [bot.id])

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
      setError(errorMessage(err, 'Failed to send command'))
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
    } catch (err) {
      setError(errorMessage(err, 'Failed to stop bot'))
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
    } catch (err) {
      setError(errorMessage(err, 'Failed to restart bot'))
    } finally {
      setRestarting(false)
    }
  }

  const pos = bot.pos || { x: 0, y: 0, z: 0 }
  const statusClass = statusStyles[bot.status] || statusStyles.offline
  const isOnline = bot.status === 'online'

  return (
    <div className="border border-neutral-800 rounded-xl p-4 bg-neutral-900/40">
      <div className="flex justify-between items-start gap-4 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-semibold text-white truncate">{bot.username}</h4>
            <span className={`text-[11px] px-2 py-0.5 rounded-full border ${statusClass}`}>
              {bot.status}
            </span>
            {bot.version && <span className="text-[10px] text-neutral-500">MC {bot.version}</span>}
          </div>
          <p className="text-xs text-neutral-500 mt-1 truncate">
            {bot.host}:{bot.port || 25565} <span className="text-neutral-700">•</span> <span className="text-neutral-600">{bot.id}</span>
          </p>
        </div>

        <div className="flex gap-2 shrink-0">
          <button
            onClick={restartBot}
            disabled={restarting}
            title="Restart this bot"
            className="inline-flex items-center gap-1.5 text-xs bg-neutral-800 text-neutral-200 border border-neutral-700 px-2.5 py-1.5 rounded-md hover:bg-neutral-700 disabled:opacity-50"
          >
            <RotateCcw size={12} />
            {restarting ? '...' : 'Restart'}
          </button>
          <button
            onClick={stopBot}
            disabled={stopping}
            className="inline-flex items-center gap-1.5 text-xs bg-red-500/10 text-red-300 border border-red-500/30 px-3 py-1.5 rounded-md hover:bg-red-500/20 disabled:opacity-50"
          >
            <Square size={12} />
            {stopping ? 'Stopping...' : 'Stop'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4 text-xs">
        <div className="bg-black/40 border border-neutral-800 rounded-md px-3 py-2 flex items-center gap-2 text-neutral-300">
          <Heart size={13} className="text-rose-400" />
          <span>{bot.health ?? 20}</span>
          <span className="text-neutral-600">HP</span>
        </div>
        <div className="bg-black/40 border border-neutral-800 rounded-md px-3 py-2 flex items-center gap-2 text-neutral-300">
          <Drumstick size={13} className="text-amber-400" />
          <span>{bot.food ?? 20}</span>
          <span className="text-neutral-600">Food</span>
        </div>
        <div className="bg-black/40 border border-neutral-800 rounded-md px-3 py-2 flex items-center gap-2 text-neutral-300 min-w-0">
          <MapPin size={13} className="text-sky-400 shrink-0" />
          <span className="truncate">{pos.x}, {pos.y}, {pos.z}</span>
        </div>
      </div>

      <div className="border border-neutral-800 rounded-lg overflow-hidden">
        <div className="h-44 overflow-y-auto bg-black p-2 text-sm font-mono space-y-1">
          {logs.length === 0 ? (
            <div className="h-full flex items-center justify-center text-neutral-600 text-xs">
              No logs for this bot yet.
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

        <form onSubmit={(e) => sendCommand(e)} className="flex border-t border-neutral-800">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={isOnline ? 'Send chat/command... (↑ for history)' : 'Bot is offline'}
            disabled={!isOnline || sending}
            className="flex-1 bg-black px-3 py-2 text-sm outline-none disabled:opacity-50"
            maxLength={256}
          />
          <button
            type="submit"
            disabled={!isOnline || sending || !input.trim()}
            className="px-3 bg-white text-black text-xs font-medium disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Send size={12} />
            Send
          </button>
        </form>
      </div>

      <MacroBar onSend={(cmd) => sendCommand(null, cmd)} disabled={!isOnline || sending} />

      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  )
}
