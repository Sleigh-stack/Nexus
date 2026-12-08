'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

interface CornerMarksProps {
  className?: string
  size?: number
  color?: string
}

/** Four subtle corner brackets — engineered framing for hero panels. */
const CornerMarks = ({ className, size = 12, color = 'border-nexus-accent/40' }: CornerMarksProps) => {
  const edge = { width: size, height: size }
  return (
    <div className={cn('pointer-events-none absolute inset-0 z-[1]', className)} aria-hidden>
      <span className={cn('absolute left-2 top-2 border-l border-t', color)} style={edge} />
      <span className={cn('absolute right-2 top-2 border-r border-t', color)} style={edge} />
      <span className={cn('absolute bottom-2 left-2 border-b border-l', color)} style={edge} />
      <span className={cn('absolute bottom-2 right-2 border-b border-r', color)} style={edge} />
    </div>
  )
}

export { CornerMarks }
