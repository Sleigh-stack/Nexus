'use client'

import { useEffect, useCallback, useMemo } from 'react'

export function useHotkeys(
  keys: string | string[],
  callback: (event: KeyboardEvent) => void,
  options: { enabled?: boolean; preventDefault?: boolean; stopPropagation?: boolean } = {}
) {
  const { enabled = true, preventDefault = true, stopPropagation = false } = options

  const keyArray = useMemo(() => (Array.isArray(keys) ? keys : [keys]), [keys])

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (!enabled) return

    const match = keyArray.some(keyCombo => {
      const parts = keyCombo.toLowerCase().split('+')
      const requiredKeys = parts.filter(p => p !== 'mod' && p !== 'meta' && p !== 'ctrl' && p !== 'shift' && p !== 'alt')
      const hasMod = parts.includes('mod') || parts.includes('meta') || parts.includes('ctrl')
      const hasShift = parts.includes('shift')
      const hasAlt = parts.includes('alt')

      const keyMatch = requiredKeys.some(k => event.key.toLowerCase() === k || event.code.toLowerCase() === k.toLowerCase())
      const modMatch = hasMod ? (event.metaKey || event.ctrlKey) : !(event.metaKey || event.ctrlKey)
      const shiftMatch = hasShift ? event.shiftKey : !event.shiftKey
      const altMatch = hasAlt ? event.altKey : !event.altKey

      return keyMatch && modMatch && shiftMatch && altMatch
    })

    if (match) {
      if (preventDefault) event.preventDefault()
      if (stopPropagation) event.stopPropagation()
      callback(event)
    }
  }, [keyArray, enabled, preventDefault, stopPropagation, callback])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])
}

export function useKeyPress(targetKey: string, callback: () => void) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === targetKey) {
        callback()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [targetKey, callback])
}