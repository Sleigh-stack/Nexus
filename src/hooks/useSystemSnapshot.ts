'use client'

import { useEffect, useState } from 'react'
import { collectSystemSnapshot, fpsMonitor, type SystemSnapshot } from '@/lib/systemMetrics'

/** Polls real browser system metrics. FPS monitor is refcounted across consumers. */
export function useSystemSnapshot(intervalMs = 2000): SystemSnapshot | null {
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null)

  useEffect(() => {
    fpsMonitor.start()
    setSnapshot(collectSystemSnapshot())
    const timer = setInterval(() => setSnapshot(collectSystemSnapshot()), intervalMs)
    return () => {
      clearInterval(timer)
      fpsMonitor.stop()
    }
  }, [intervalMs])

  return snapshot
}
