'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNexusStore } from '@/store/nexusStore'
import { sfx } from '@/lib/sound'

interface BootProps {
  onComplete: () => void
}

const STAGE_MS = 5200
const STATUS_SEQUENCE: { at: number; label: string; tone: string }[] = [
  { at: 3400, label: 'INITIALIZING', tone: 'text-nexus-fg-muted' },
  { at: 4000, label: 'SYNCHRONIZING', tone: 'text-nexus-blue' },
  { at: 4600, label: 'ONLINE', tone: 'text-nexus-accent' },
]

/* Tiny ambient motes for the opening black field — cheap divs, GPU-composited. */
const BootMotes = ({ count = 36 }: { count?: number }) => {
  const motes = React.useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        top: Math.random() * 100,
        size: 1 + Math.random() * 2,
        delay: Math.random() * 1.4,
        duration: 3 + Math.random() * 4,
        hue: Math.random() > 0.7 ? 'rgba(59,130,246,0.5)' : 'rgba(0,212,170,0.4)',
      })),
    [count]
  )
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden>
      {motes.map((m) => (
        <span
          key={m.id}
          className="absolute rounded-full"
          style={{
            left: `${m.left}%`,
            top: `${m.top}%`,
            width: m.size,
            height: m.size,
            background: m.hue,
            opacity: 0,
            animation: `moteFloat ${m.duration}s ease-in-out ${m.delay}s infinite`,
          }}
        />
      ))}
    </div>
  )
}

/* A sparse activation grid — nodes light up in sequence like hardware coming online. */
const BootNodes = () => {
  const nodes = React.useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        col: i % 6,
        row: Math.floor(i / 6),
        delay: 1.7 + (i % 12) * 0.12,
      })),
    []
  )
  return (
    <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
      <div className="grid grid-cols-6 gap-x-8 gap-y-6 opacity-60">
        {nodes.map((n) => (
          <span
            key={n.id}
            className="w-1 h-1 rounded-full bg-nexus-accent/70"
            style={{ animation: `nodeBoot 2.4s ease-out ${n.delay}s forwards`, opacity: 0 }}
          />
        ))}
      </div>
    </div>
  )
}

const BootSequence = ({ onComplete }: BootProps) => {
  const bootSequenceSeen = useNexusStore((s) => s.bootSequenceSeen)
  const markBootSequenceSeen = useNexusStore((s) => s.markBootSequenceSeen)
  const reducedMotion = useNexusStore((s) => s.reducedMotion)
  const [visible, setVisible] = React.useState(false)
  const [exiting, setExiting] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const [statusIdx, setStatusIdx] = React.useState(-1)
  const [stage, setStage] = React.useState(0)
  const timerRef = React.useRef<number[]>([])

  const play = React.useMemo(
    () => !bootSequenceSeen && typeof window !== 'undefined',
    [bootSequenceSeen]
  )

  const finish = React.useCallback(() => {
    sfx.emit('boot-complete')
    markBootSequenceSeen()
    setExiting(true)
    window.setTimeout(() => {
      setVisible(false)
      onComplete()
    }, reducedMotion ? 300 : 700)
  }, [markBootSequenceSeen, onComplete, reducedMotion])

  React.useEffect(() => {
    if (!play) {
      onComplete()
      return
    }
    sfx.emit('boot-start')
    setVisible(true)

    const timers: number[] = []
    timerRef.current = timers
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms))
    }

    // Staged choreography
    at(0, () => setStage(1)) // motes
    at(700, () => setStage(2)) // telemetry header
    at(1200, () => setStage(3)) // scanline
    at(1800, () => setStage(4)) // nodes
    at(2800, () => setStage(5)) // NEXUS title + progress
    at(3300, () => setStatusIdx(0))

    // Progress counter 0 → 100
    const step = 40
    let p = 0
    const prog = window.setInterval(() => {
      p = Math.min(100, p + step)
      setProgress(p)
    }, (STAGE_MS - 2500) / (100 / step))
    timers.push(prog as unknown as number)

    // Status transitions
    STATUS_SEQUENCE.forEach((s, i) => {
      if (i === 0) return
      at(s.at - 2400, () => setStatusIdx(i))
    })

    // Auto-finish
    at(STAGE_MS, finish)

    // Skip on interaction
    const skip = () => finish()
    window.addEventListener('pointerdown', skip, { once: true })
    window.addEventListener('keydown', skip, { once: true })
    timers.push(window.setTimeout(() => {
      window.removeEventListener('pointerdown', skip)
      window.removeEventListener('keydown', skip)
    }, STAGE_MS + 500))

    return () => {
      timers.forEach((t) => clearTimeout(t))
      clearInterval(prog)
      window.removeEventListener('pointerdown', skip)
      window.removeEventListener('keydown', skip)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play])

  // Reduced motion: short, calm entrance.
  if (reducedMotion && play) {
    return (
      <motion.div
        initial={{ opacity: 1 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[120] bg-black flex flex-col items-center justify-center"
      >
        <div className="font-display text-5xl font-bold tracking-[0.25em] text-white">NEXUS</div>
        <div className="mt-3 font-mono text-[10px] tracking-[0.4em] text-nexus-accent uppercase">Online</div>
        <div className="mt-6 w-40 h-px bg-white/20 overflow-hidden">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '0%' }}
            transition={{ duration: 1.6, ease: 'easeOut' }}
            className="h-full bg-nexus-accent"
          />
        </div>
      </motion.div>
    )
  }

  if (!play || !visible) return null

  const currentStatus = statusIdx >= 0 ? STATUS_SEQUENCE[statusIdx] : null

  return (
    <AnimatePresence>
      {visible && !exiting && (
        <motion.div
          key="boot"
          exit={{ opacity: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[120] bg-black overflow-hidden cursor-pointer"
          onPointerDown={finish}
        >
          {/* Ambient light — slowly blooms from the core position */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.25, 0.5] }}
            transition={{ duration: 3.4, times: [0, 0.5, 1] }}
            className="absolute inset-0"
            style={{ background: 'radial-gradient(ellipse 60% 45% at 50% 42%, rgba(59,130,246,0.10), transparent 70%)' }}
          />

          {/* Vignette */}
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 90% 80% at 50% 50%, transparent 55%, rgba(0,0,0,0.7))' }} />

          <BootMotes />

          {stage >= 3 && <BootNodes />}

          {/* Scanline sweep */}
          {stage >= 3 && (
            <motion.div
              initial={{ top: '-10%' }}
              animate={{ top: '110%' }}
              transition={{ duration: 1.9, ease: 'easeInOut', delay: 0.1 }}
              className="absolute left-0 right-0 h-px"
              style={{ background: 'linear-gradient(to right, transparent, rgba(59,130,246,0.5), rgba(0,212,170,0.35), transparent)', boxShadow: '0 0 24px rgba(59,130,246,0.35)' }}
            />
          )}

          {/* Telemetry header */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7, duration: 0.6 }}
            className="absolute left-8 top-8 font-mono text-[10px] leading-relaxed tracking-[0.2em] text-nexus-fg-muted/80 select-none"
          >
            <div className="text-nexus-fg/50">SYSTEM 01 — SENTIENT DIVISION</div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-nexus-accent animate-pulse" />
              NEXUS SYSTEM
              <span className="text-nexus-fg/40">INITIALIZING...</span>
            </div>
          </motion.div>

          {/* Centerpiece */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {stage >= 5 && (
              <>
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  className="font-mono text-[10px] tracking-[0.5em] text-nexus-blue/90 uppercase mb-4"
                >
                  Your Intelligence Layer
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, letterSpacing: '0.6em', scale: 1.04 }}
                  animate={{ opacity: 1, letterSpacing: '0.28em', scale: 1 }}
                  transition={{ delay: 0.3, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
                  className="font-display font-bold text-white text-[clamp(3rem,13vw,6.5rem)] leading-none tracking-[0.28em] select-none"
                  style={{ textShadow: '0 0 60px rgba(59,130,246,0.35)' }}
                >
                  NEXUS
                </motion.div>

                {/* Progress */}
                <div className="mt-10 w-64 max-w-[70vw]">
                  <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.25em] text-nexus-fg-muted mb-2">
                    <span>BOOT SEQUENCE</span>
                    <span className="text-nexus-fg">{progress}%</span>
                  </div>
                  <div className="h-px bg-white/10 overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-nexus-blue to-nexus-accent"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {/* Status */}
                <div className="mt-8 h-4 flex items-center gap-3 font-mono text-[10px] tracking-[0.35em]">
                  <AnimatePresence mode="wait">
                    {currentStatus && (
                      <motion.span
                        key={currentStatus.label}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.25 }}
                        className={`flex items-center gap-2.5 ${currentStatus.tone}`}
                      >
                        <span className="relative flex w-1.5 h-1.5">
                          <span className="absolute inline-flex h-full w-full rounded-full bg-current opacity-60 animate-ping" />
                          <span className="relative inline-flex rounded-full w-1.5 h-1.5 bg-current" />
                        </span>
                        {currentStatus.label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              </>
            )}
          </div>

          {/* Skip hint */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2.2, duration: 0.6 }}
            className="absolute bottom-8 w-full text-center font-mono text-[9px] tracking-[0.3em] text-nexus-fg-muted/50 select-none"
          >
            CLICK ANYWHERE OR PRESS ANY KEY TO SKIP
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export { BootSequence }
