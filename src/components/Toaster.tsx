'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react'
import { useNexusStore } from '@/store/nexusStore'
import type { Toast } from '@/types'
import { cn } from '@/lib/utils'

const toastIcons = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
}

const toastColors = {
  success: 'text-nexus-accent',
  error: 'text-nexus-danger',
  warning: 'text-nexus-warning',
  info: 'text-nexus-blue',
}

const ToastItem = ({ toast }: { toast: Toast }) => {
  const removeToast = useNexusStore((s) => s.removeToast)
  const Icon = toastIcons[toast.type]

  React.useEffect(() => {
    const duration = toast.duration ?? 4000
    const timer = setTimeout(() => removeToast(toast.id), duration)
    return () => clearTimeout(timer)
  }, [toast.id, toast.duration, removeToast])

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60, scale: 0.95 }}
      transition={{ type: 'spring', damping: 25, stiffness: 320 }}
      className="glass-strong border border-nexus-border rounded-xl shadow-glow-lg w-full max-w-sm p-4 flex items-start gap-3"
    >
      <Icon className={cn('w-5 h-5 mt-0.5 flex-shrink-0', toastColors[toast.type])} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-nexus-fg">{toast.title}</p>
        {toast.message && (
          <p className="text-sm text-nexus-fg-secondary mt-0.5">{toast.message}</p>
        )}
      </div>
      <button
        onClick={() => removeToast(toast.id)}
        className="text-nexus-fg-muted hover:text-nexus-fg transition-colors flex-shrink-0"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </motion.div>
  )
}

const Toaster = () => {
  const toasts = useNexusStore((s) => s.toasts)

  return (
    <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 items-end pointer-events-none">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto w-full max-w-sm">
            <ToastItem toast={toast} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export { Toaster }
