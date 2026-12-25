import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const VARIANTS = {
  success: { icon: CheckCircle2, border: 'border-emerald-500/30', bg: 'bg-emerald-500/10', iconColor: 'text-emerald-400' },
  error: { icon: AlertCircle, border: 'border-rose-500/30', bg: 'bg-rose-500/10', iconColor: 'text-rose-400' },
  info: { icon: Info, border: 'border-accent-500/30', bg: 'bg-accent-500/10', iconColor: 'text-accent-400' }
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback((message, type = 'info', duration = 4200) => {
    const id = ++idRef.current
    setToasts((prev) => [...prev.slice(-4), { id, message, type }])
    if (duration) setTimeout(() => dismiss(id), duration)
    return id
  }, [dismiss])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed top-5 right-5 z-[100] flex flex-col gap-2.5 w-[min(360px,calc(100vw-2.5rem))] pointer-events-none" role="status" aria-live="polite">
        {toasts.map((t) => {
          const v = VARIANTS[t.type] || VARIANTS.info
          const Icon = v.icon
          return (
            <div key={t.id} className={`animate-toast-in pointer-events-auto flex items-start gap-3 rounded-xl border ${v.border} ${v.bg} backdrop-blur-xl bg-[#0f1523]/95 px-3.5 py-3 shadow-2xl`}>
              <Icon size={17} className={`${v.iconColor} mt-0.5 shrink-0`} />
              <p className="text-[13px] text-slate-100 leading-snug flex-1 break-words">{t.message}</p>
              <button onClick={() => dismiss(t.id)} className="text-slate-500 hover:text-slate-200" aria-label="Dismiss notification">
                <X size={14} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
