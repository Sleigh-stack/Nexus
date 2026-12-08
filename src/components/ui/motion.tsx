'use client'

import * as React from 'react'
import { motion } from 'framer-motion'

// Standard NEXUS easing: fast start, long settle — physical, not floaty.
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

interface RevealProps {
  children: React.ReactNode
  className?: string
  delay?: number
  y?: number
}

/** Single-element entrance reveal. Respects prefers-reduced-motion via MotionConfig. */
const Reveal = ({ children, className, delay = 0, y = 16 }: RevealProps) => (
  <motion.div
    className={className}
    initial={{ opacity: 0, y }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay, ease: EASE }}
  >
    {children}
  </motion.div>
)

interface StaggerProps {
  children: React.ReactNode
  className?: string
  delay?: number
  gap?: number
}

/** Container that staggers its <StaggerItem> children on mount. */
const Stagger = ({ children, className, delay = 0, gap = 0.055 }: StaggerProps) => (
  <motion.div
    className={className}
    initial="hidden"
    animate="show"
    variants={{
      hidden: {},
      show: { transition: { staggerChildren: gap, delayChildren: delay } },
    }}
  >
    {children}
  </motion.div>
)

interface StaggerItemProps {
  children: React.ReactNode
  className?: string
  y?: number
}

const StaggerItem = ({ children, className, y = 14 }: StaggerItemProps) => (
  <motion.div
    className={className}
    variants={{
      hidden: { opacity: 0, y },
      show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
    }}
  >
    {children}
  </motion.div>
)

interface AnimatedNumberProps {
  value: number
  className?: string
  format?: (n: number) => string
  duration?: number
}

/** Count-up transition for numeric values. */
const AnimatedNumber = ({ value, className, format, duration = 700 }: AnimatedNumberProps) => {
  const [display, setDisplay] = React.useState(value)
  const prevRef = React.useRef(value)

  React.useEffect(() => {
    const from = prevRef.current
    const to = value
    if (from === to) return
    prevRef.current = to

    const start = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min((t - start) / duration, 1)
      const eased = 1 - Math.pow(1 - p, 3)
      setDisplay(from + (to - from) * eased)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])

  const text = format ? format(display) : Math.round(display).toLocaleString()
  return <span className={className}>{text}</span>
}

export { Reveal, Stagger, StaggerItem, AnimatedNumber }
