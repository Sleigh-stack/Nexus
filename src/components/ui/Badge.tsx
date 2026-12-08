import * as React from 'react'
import { cn } from '@/lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'accent'
  size?: 'sm' | 'md' | 'lg'
  dot?: boolean
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'md', dot = false, children, ...props }, ref) => {
    const variants = {
      default: 'bg-nexus-bg-tertiary text-nexus-fg-secondary border border-nexus-border',
      success: 'bg-nexus-accent/20 text-nexus-accent border border-nexus-accent/30',
      warning: 'bg-nexus-warning/20 text-nexus-warning border border-nexus-warning/30',
      danger: 'bg-nexus-danger/20 text-nexus-danger border border-nexus-danger/30',
      info: 'bg-nexus-blue/20 text-nexus-blue border border-nexus-blue/30',
      accent: 'bg-nexus-accent/20 text-nexus-accent border border-nexus-accent/30',
    }

    const sizes = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-2.5 py-1 text-xs',
      lg: 'px-3 py-1.5 text-sm',
    }

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full font-medium',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {dot && (
          <span
            className={cn(
              'rounded-full',
              variant === 'default' && 'bg-nexus-fg-muted',
              variant === 'success' && 'bg-nexus-accent',
              variant === 'warning' && 'bg-nexus-warning',
              variant === 'danger' && 'bg-nexus-danger',
              variant === 'info' && 'bg-nexus-blue',
              variant === 'accent' && 'bg-nexus-accent',
              size === 'sm' && 'w-1.5 h-1.5',
              size === 'md' && 'w-2 h-2',
              size === 'lg' && 'w-2.5 h-2.5'
            )}
          />
        )}
        {children}
      </span>
    )
  }
)

Badge.displayName = 'Badge'

export { Badge }