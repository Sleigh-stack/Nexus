import { useEffect, useState, lazy, Suspense } from 'react'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
import { ShieldCheck } from 'lucide-react'
import { useNexusStore } from '@/store/nexusStore'
import { Sidebar } from '@/components/Sidebar'
import { CursorGlow } from '@/components/CursorGlow'
import { BootSequence } from '@/components/BootSequence'
import { TopBar } from '@/components/TopBar'
import { sfx } from '@/lib/sound'
import { Dashboard } from '@/components/Dashboard'
import { Projects } from '@/components/Projects'
import { Analytics } from '@/components/Analytics'
import { ActivityStream } from '@/components/ActivityStream'
import { SystemView } from '@/components/SystemView'
import { Settings } from '@/components/Settings'
import { CommandPalette } from '@/components/CommandPalette'
import { Toaster } from '@/components/Toaster'
import { ParticleField } from '@/components/three'
import { useHotkeys } from '@/hooks/useHotkeys'
import { clearAIActions } from '@/lib/aiActions'
import { logLine } from '@/lib/telemetry'
import { checkRelay } from '@/ai/client'

const AIConsole = lazy(() => import('@/components/AIConsole').then((m) => ({ default: m.AIConsole })))

const viewComponents: Record<string, React.ComponentType> = {
  dashboard: Dashboard,
  projects: Projects,
  analytics: Analytics,
  activity: ActivityStream,
  system: SystemView,
  settings: Settings,
  ai: AIConsole,
}

function App() {
  const activeView = useNexusStore((s) => s.activeView)
  const setActiveView = useNexusStore((s) => s.setActiveView)
  const theme = useNexusStore((s) => s.theme)
  const setTheme = useNexusStore((s) => s.setTheme)
  const checkKonami = useNexusStore((s) => s.checkKonami)
  const developerMode = useNexusStore((s) => s.developerMode)
  const keyboardShortcutsEnabled = useNexusStore((s) => s.keyboardShortcutsEnabled)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  // Apply theme class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light')
    document.documentElement.style.colorScheme = theme
  }, [theme])

  // Boot sequence: NEXUS core init + provider detection
  useEffect(() => {
    const store = useNexusStore.getState()
    logLine('NEXUS CORE INITIALIZED — v1.0.0', 'success', 'CORE')
    logLine(`THEME ${theme === 'dark' ? 'DARK' : 'LIGHT'} • SHORTCUTS ${store.keyboardShortcutsEnabled ? 'ENABLED' : 'DISABLED'}`, 'info', 'CORE')

    const boot = async () => {
      const relay = await checkRelay(true)
      const config = useNexusStore.getState().aiConfig
      if (config.provider === 'demo') {
        logLine(`PROVIDER: ${config.model} — DEMO MODE (no network)`, 'warn', 'NET')
      } else if (relay) {
        logLine('PROVIDER RELAY ESTABLISHED — key held server-side', 'success', 'NET')
      } else if (config.apiKey && config.baseUrl) {
        logLine(`PROVIDER CONFIGURED — direct browser connection (${config.model})`, 'info', 'NET')
      } else {
        logLine('NO PROVIDER CONFIGURED — falling back to demo mode', 'warn', 'NET')
      }
    }
    void boot()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Konami code easter egg
  useEffect(() => {
    const handler = (e: KeyboardEvent) => checkKonami(e.code)
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [checkKonami])

  // View switching hotkeys
  useHotkeys(
    ['mod+1', 'mod+2', 'mod+3', 'mod+4', 'mod+5', 'mod+6', 'mod+7'],
    (e) => {
      const views = ['dashboard', 'projects', 'ai', 'analytics', 'activity', 'system', 'settings']
      const idx = Number(e.key) - 1
      if (idx >= 0 && idx < views.length) setActiveView(views[idx] as never)
    },
    { enabled: keyboardShortcutsEnabled }
  )

  useHotkeys(
    'mod+,',
    () => setActiveView('settings'),
    { enabled: keyboardShortcutsEnabled }
  )

  useHotkeys(
    'mod+shift+t',
    () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    { enabled: keyboardShortcutsEnabled }
  )

  useHotkeys(
    'mod+shift+r',
    () => setActiveView('ai'),
    { enabled: keyboardShortcutsEnabled }
  )

  // Reset AI status timers on unmount
  useEffect(() => () => clearAIActions(), [])

  const ActiveView = viewComponents[activeView] ?? Dashboard

  // Camera-language transitions: each view enters from a different depth/direction.
  const viewMotion: Record<string, { initial: Record<string, number>; animate: Record<string, number>; exit: Record<string, number> }> = {
    dashboard: { initial: { opacity: 0, scale: 0.985, y: 10 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 1.01, y: -8 } },
    projects: { initial: { opacity: 0, x: 28 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -20 } },
    ai: { initial: { opacity: 0, scale: 0.98, y: 14 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 1.02, y: -10 } },
    analytics: { initial: { opacity: 0, y: 22, scale: 0.99 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -16 } },
    activity: { initial: { opacity: 0, x: -24 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: 18 } },
    system: { initial: { opacity: 0, scale: 0.97, z: -40 }, animate: { opacity: 1, scale: 1, z: 0 }, exit: { opacity: 0, scale: 1.02 } },
    settings: { initial: { opacity: 0, y: -14 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 10 } },
  }

  // Emit a navigation event for the audio layer + system log.
  useEffect(() => {
    sfx.emit('navigate', activeView)
  }, [activeView])

  return (
    // Background stays on <html> (index.css); this shell must stay transparent
    // so the fixed z-[-10] particle canvas shows through behind the content.
    // MotionConfig makes every framer-motion animation respect prefers-reduced-motion.
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-nexus-fg">
        <ParticleField />
        <CursorGlow />
        <div className="environment-grid" aria-hidden />
        <div className="environment-vignette" aria-hidden />
        <BootSequence onComplete={() => undefined} />

        <div className="relative flex min-h-screen">
          <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

          <div className="flex-1 flex flex-col min-w-0">
            <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />

            <main className="flex-1 px-4 md:px-8 py-6 md:py-8">
              <div className="mx-auto max-w-[1400px]">
                <AnimatePresence mode="wait">
                <motion.div
                  key={activeView}
                  initial={viewMotion[activeView].initial}
                  animate={viewMotion[activeView].animate}
                  exit={viewMotion[activeView].exit}
                  transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                >
                    <Suspense
                      fallback={
                        <div className="flex items-center justify-center py-32">
                          <div className="w-8 h-8 border-2 border-nexus-accent border-t-transparent rounded-full animate-spin" />
                        </div>
                      }
                    >
                      <ActiveView />
                    </Suspense>
                  </motion.div>
                </AnimatePresence>
              </div>
            </main>
          </div>
        </div>

        <CommandPalette />
        <Toaster />

        {/* Dev mode diagnostics overlay */}
        <AnimatePresence>
          {developerMode && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="fixed bottom-4 left-4 z-40 glass-strong border border-nexus-accent/40 rounded-xl p-3 w-60"
            >
              <div className="flex items-center gap-2 mb-2">
                <ShieldCheck className="w-4 h-4 text-nexus-accent" />
                <span className="text-xs font-mono uppercase tracking-widest text-nexus-accent">Dev Mode</span>
              </div>
              <div className="space-y-1 font-mono text-[11px] text-nexus-fg-secondary">
                <div className="flex justify-between"><span>store</span><span className="text-nexus-fg">persisted</span></div>
                <div className="flex justify-between"><span>view</span><span className="text-nexus-fg capitalize">{activeView}</span></div>
                <div className="flex justify-between"><span>theme</span><span className="text-nexus-fg">{theme}</span></div>
                <div className="flex justify-between"><span>konami</span><span className="text-nexus-accent">enabled</span></div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

export default App
