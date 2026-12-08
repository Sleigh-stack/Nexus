'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  FolderGit,
  BarChart2,
  Activity,
  Server,
  Settings,
  ChevronLeft,
  Hexagon,
  X,
  Zap,
  BrainCircuit,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useNexusStore } from '@/store/nexusStore'

interface NavItem {
  id: 'dashboard' | 'projects' | 'ai' | 'analytics' | 'activity' | 'system' | 'settings'
  label: string
  icon: React.ComponentType<{ className?: string }>
  shortcut?: string
}

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, shortcut: '⌘1' },
      { id: 'projects', label: 'Projects', icon: FolderGit, shortcut: '⌘2' },
    ],
  },
  {
    label: 'Core',
    items: [
      { id: 'ai', label: 'AI Console', icon: BrainCircuit, shortcut: '⌘3' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { id: 'analytics', label: 'Analytics', icon: BarChart2, shortcut: '⌘4' },
      { id: 'activity', label: 'Activity', icon: Activity, shortcut: '⌘5' },
    ],
  },
  {
    label: 'Infrastructure',
    items: [
      { id: 'system', label: 'System', icon: Server, shortcut: '⌘6' },
      { id: 'settings', label: 'Settings', icon: Settings, shortcut: '⌘7' },
    ],
  },
]

interface SidebarProps {
  mobileOpen: boolean
  onCloseMobile: () => void
}

const Sidebar = ({ mobileOpen, onCloseMobile }: SidebarProps) => {
  const activeView = useNexusStore((s) => s.activeView)
  const setActiveView = useNexusStore((s) => s.setActiveView)
  const sidebarCollapsed = useNexusStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useNexusStore((s) => s.toggleSidebar)
  const isSystemHealthy = useNexusStore((s) => s.isSystemHealthy)

  const handleNavigate = (id: NavItem['id']) => {
    setActiveView(id)
    onCloseMobile()
  }

  const renderNav = (collapsed: boolean) => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-5 h-16 border-b border-nexus-border flex-shrink-0', collapsed && 'justify-center px-0')}>
        <div className="relative flex-shrink-0">
          <div className="absolute inset-0 bg-nexus-accent/30 blur-lg rounded-full" />
          <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-nexus-accent to-nexus-blue flex items-center justify-center shadow-glow">
            <Hexagon className="w-5 h-5 text-nexus-bg" />
          </div>
        </div>
        {!collapsed && (
          <div className="leading-tight min-w-0">
            <div className="font-display font-bold text-lg tracking-[0.18em] gradient-text">NEXUS</div>
            <div className="text-[10px] font-mono text-nexus-fg-muted tracking-widest uppercase">AI Command Center</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto scrollbar-hide px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-[0.2em] text-nexus-fg-muted">
                {group.label}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = activeView === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavigate(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      'relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group',
                      collapsed && 'justify-center px-0',
                      isActive
                        ? 'text-nexus-accent bg-nexus-accent/10'
                        : 'text-nexus-fg-secondary hover:text-nexus-fg hover:bg-nexus-bg-tertiary'
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={`nav-active-${collapsed ? 'c' : 'e'}`}
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 rounded-full bg-nexus-accent shadow-glow"
                      />
                    )}
                    <item.icon className={cn('w-[18px] h-[18px] flex-shrink-0 transition-colors', isActive && 'drop-shadow-[0_0_6px_rgba(0,212,170,0.6)]')} />
                    {!collapsed && (
                      <span className="flex-1 text-left truncate">{item.label}</span>
                    )}
                    {!collapsed && item.shortcut && (
                      <kbd className="text-[10px] font-mono text-nexus-fg-muted bg-nexus-bg-tertiary border border-nexus-border rounded px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        {item.shortcut}
                      </kbd>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-nexus-border p-3 space-y-2 flex-shrink-0">
        {!collapsed && (
          <div className="px-2 py-2 rounded-xl glass-hover">
            <div className="flex items-center gap-2.5">
              <span className={cn('relative flex w-2 h-2', isSystemHealthy && 'animate-pulse-slow')}>
                <span className={cn('absolute inline-flex h-full w-full rounded-full opacity-60', isSystemHealthy ? 'bg-nexus-accent' : 'bg-nexus-danger')} />
                <span className={cn('relative inline-flex rounded-full w-2 h-2', isSystemHealthy ? 'bg-nexus-accent' : 'bg-nexus-danger')} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-nexus-fg">
                  {isSystemHealthy ? 'All systems operational' : 'System degraded'}
                </div>
                <div className="text-[10px] font-mono text-nexus-fg-muted">nexus v0.9.4 • edge</div>
              </div>
            </div>
          </div>
        )}

        <div className={cn('flex items-center gap-1', collapsed && 'flex-col')}>
          <button
            onClick={toggleSidebar}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-nexus-fg-muted hover:text-nexus-fg hover:bg-nexus-bg-tertiary transition-colors',
              collapsed ? 'justify-center w-full' : 'flex-1'
            )}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronLeft className={cn('w-4 h-4 transition-transform duration-300', collapsed && 'rotate-180')} />
            {!collapsed && <span className="text-xs">Collapse</span>}
          </button>
          <div className={cn('flex items-center gap-1 px-2 py-1.5 rounded-xl text-[10px] font-mono text-nexus-fg-muted', collapsed && 'flex-col')}>
            <Zap className="w-3 h-3 text-nexus-accent" />
            {!collapsed && <span>GPU-accelerated</span>}
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:block sticky top-0 h-screen glass-strong border-r border-nexus-border transition-all duration-300 z-30 flex-shrink-0',
          sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
        )}
      >
        {renderNav(sidebarCollapsed)}
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-nexus-bg/70 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="fixed inset-y-0 left-0 z-50 w-[264px] glass-strong border-r border-nexus-border lg:hidden"
            >
              <button
                onClick={onCloseMobile}
                className="absolute top-5 right-4 z-10 text-nexus-fg-muted hover:text-nexus-fg transition-colors"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
              {renderNav(false)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}

export { Sidebar }
