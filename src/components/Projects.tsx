'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FolderGit,
  GitBranch,
  Star,
  Clock,
  CheckCircle,
  AlertTriangle,
  Archive,
  ExternalLink,
  Search,
  Filter,
  Grid,
  List,
  ChevronDown,
  X
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useNexusStore } from '@/store/nexusStore'
import type { Project } from '@/types'
import { STATUS_COLORS, STATUS_LABELS } from '@/types'
import { Card, CardHeader, CardTitle, CardContent, Badge, Button, Input, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DialogFooter } from '@/components/ui'
import { formatNumber } from '@/lib/utils'
import { ProjectIntelligence } from '@/components/ProjectIntelligence'

const statusIcons = {
  active: CheckCircle,
  beta: AlertTriangle,
  maintenance: Archive,
  archived: Archive,
}

const Projects = () => {
  const { projects, selectedProject, selectProject, setActiveView } = useNexusStore()
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid')
  const [searchQuery, setSearchQuery] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState<string>('all')
  const [sortBy, setSortBy] = React.useState<'updated' | 'name' | 'progress' | 'stars'>('updated')
  const [showDetail, setShowDetail] = React.useState(false)

  const filteredProjects = React.useMemo(() => {
    return projects
      .filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.technology.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
        const matchesStatus = statusFilter === 'all' || p.status === statusFilter
        return matchesSearch && matchesStatus
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'name': return a.name.localeCompare(b.name)
          case 'progress': return b.progress - a.progress
          case 'stars': return b.stars - a.stars
          default: return b.lastUpdated - a.lastUpdated
        }
      })
  }, [projects, searchQuery, statusFilter, sortBy])

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    if (days === 0) return 'Today'
    if (days === 1) return 'Yesterday'
    if (days < 7) return `${days}d ago`
    if (days < 30) return `${Math.floor(days / 7)}w ago`
    return date.toLocaleDateString()
  }

  const handleProjectClick = (project: Project) => {
    selectProject(project)
    setShowDetail(true)
  }

  if (showDetail && selectedProject) {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="glass-strong rounded-3xl border border-nexus-border max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between p-6 border-b border-nexus-border">
              <div>
                <h2 className="text-2xl font-bold text-nexus-fg">{selectedProject.name}</h2>
                <p className="text-nexus-fg-secondary mt-1">{selectedProject.description}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => { selectProject(null); setShowDetail(false); }}>
                <X className="w-5 h-5" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card variant="bordered" padding="md">
                  <div className="text-nexus-fg-muted text-sm">Status</div>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant={selectedProject.status === 'active' ? 'success' : selectedProject.status === 'beta' ? 'info' : 'warning'} dot>
                      {STATUS_LABELS[selectedProject.status]}
                    </Badge>
                  </div>
                </Card>
                <Card variant="bordered" padding="md">
                  <div className="text-nexus-fg-muted text-sm">Progress</div>
                  <div className="mt-1">
                    <div className="h-2 bg-nexus-bg-tertiary rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${selectedProject.progress}%` }}
                        className="h-full rounded-full bg-nexus-accent"
                      />
                    </div>
                    <div className="text-right text-sm font-mono text-nexus-accent mt-1">{selectedProject.progress}%</div>
                  </div>
                </Card>
                <Card variant="bordered" padding="md">
                  <div className="text-nexus-fg-muted text-sm">Last Updated</div>
                  <div className="font-mono text-nexus-fg mt-1">{formatDate(selectedProject.lastUpdated)}</div>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Technology Stack</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {selectedProject.technology.map(tech => (
                      <Badge key={tech} variant="accent">{tech}</Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card variant="bordered" padding="md" className="text-center">
                  <div className="text-3xl font-bold text-nexus-fg">{formatNumber(selectedProject.stars)}</div>
                  <div className="text-nexus-fg-muted text-sm">Stars</div>
                </Card>
                <Card variant="bordered" padding="md" className="text-center">
                  <div className="text-3xl font-bold text-nexus-fg">{selectedProject.deployments}</div>
                  <div className="text-nexus-fg-muted text-sm">Deployments</div>
                </Card>
                <Card variant="bordered" padding="md" className="text-center">
                  <div className="text-3xl font-bold text-nexus-fg">{selectedProject.issues}</div>
                  <div className="text-nexus-fg-muted text-sm">Open Issues</div>
                </Card>
                <Card variant="bordered" padding="md" className="text-center">
                  <div className="text-3xl font-bold text-nexus-fg">{selectedProject.contributors}</div>
                  <div className="text-nexus-fg-muted text-sm">Contributors</div>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Description</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-nexus-fg-secondary whitespace-pre-wrap">{selectedProject.description}</p>
                </CardContent>
              </Card>
            </div>

            <DialogFooter className="p-6 border-t border-nexus-border">
              <Button variant="secondary" onClick={() => setActiveView('projects')}>
                <GitBranch className="w-4 h-4 mr-2" />
                View Repository
              </Button>
              <Button>
                <ExternalLink className="w-4 h-4 mr-2" />
                Open in Browser
              </Button>
            </DialogFooter>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    )
  }

  return (
    <div className="space-y-6 animate-in animate-slide-up">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-nexus-fg tracking-tight">Projects</h1>
          <p className="text-nexus-fg-secondary mt-1">{projects.length} projects • {projects.filter(p => p.status === 'active').length} active</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-nexus-fg-muted" />
            <Input
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 w-64 h-10"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm" className="h-10">
                <Filter className="w-4 h-4 mr-2" />
                Status: {statusFilter === 'all' ? 'All' : STATUS_LABELS[statusFilter as Project['status']]}
                <ChevronDown className="w-4 h-4 ml-2" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onSelect={() => setStatusFilter('all')}>All Statuses</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setStatusFilter('active')}>Active</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setStatusFilter('beta')}>Beta</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setStatusFilter('maintenance')}>Maintenance</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setStatusFilter('archived')}>Archived</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm" className="h-10">
                <GitBranch className="w-4 h-4 mr-2" />
                Sort: {sortBy}
                <ChevronDown className="w-4 h-4 ml-2" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onSelect={() => setSortBy('updated')}>Recently Updated</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSortBy('name')}>Name</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSortBy('progress')}>Progress</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSortBy('stars')}>Stars</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="flex items-center gap-1 bg-nexus-bg-secondary border border-nexus-border rounded-xl p-1">
            <Button
              variant={viewMode === 'grid' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('grid')}
              className="p-2 h-10"
              aria-label="Grid view"
            >
              <Grid className="w-4 h-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('list')}
              className="p-2 h-10"
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <ProjectIntelligence />
      </motion.div>

      <AnimatePresence mode="wait">
        {viewMode === 'grid' ? (
          <motion.div
            key="grid"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {filteredProjects.map((project, index) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                transition={{ delay: 0.1 + index * 0.05 }}
              >
                <ProjectCard project={project} onClick={() => handleProjectClick(project)} />
              </motion.div>
            ))}
            {filteredProjects.length === 0 && (
              <div className="col-span-full text-center py-12">
                <FolderGit className="w-12 h-12 mx-auto text-nexus-fg-muted/50 mb-4" />
                <p className="text-nexus-fg-secondary">No projects found</p>
                <p className="text-sm text-nexus-fg-muted mt-1">Try adjusting your search or filters</p>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-3"
          >
            {filteredProjects.map((project, index) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: 0.1 + index * 0.03 }}
              >
                <ProjectCardList project={project} onClick={() => handleProjectClick(project)} />
              </motion.div>
            ))}
            {filteredProjects.length === 0 && (
              <div className="text-center py-12">
                <FolderGit className="w-12 h-12 mx-auto text-nexus-fg-muted/50 mb-4" />
                <p className="text-nexus-fg-secondary">No projects found</p>
                <p className="text-sm text-nexus-fg-muted mt-1">Try adjusting your search or filters</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const ProjectCard = ({ project, onClick }: { project: Project; onClick: () => void }) => {
  const StatusIcon = statusIcons[project.status]

  return (
    <Card className="group cursor-pointer" hover onClick={onClick}>
      <div className="flex items-start justify-between mb-4">
        <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', `bg-[${STATUS_COLORS[project.status]}]/20 text-[${STATUS_COLORS[project.status]}]`)}>
          <StatusIcon className="w-6 h-6" />
        </div>
        <Badge variant={project.status === 'active' ? 'success' : project.status === 'beta' ? 'info' : 'warning'} className="text-xs">
          {STATUS_LABELS[project.status]}
        </Badge>
      </div>

      <h3 className="text-lg font-semibold text-nexus-fg mb-2 group-hover:text-nexus-accent transition-colors">{project.name}</h3>
      <p className="text-nexus-fg-secondary text-sm mb-4 line-clamp-2">{project.description}</p>

      <div className="flex flex-wrap gap-1.5 mb-4">
        {project.technology.slice(0, 4).map(tech => (
          <Badge key={tech} variant="default" className="text-[10px]">{tech}</Badge>
        ))}
        {project.technology.length > 4 && (
          <Badge variant="default" className="text-[10px]">+{project.technology.length - 4}</Badge>
        )}
      </div>

      <div className="space-y-3 border-t border-nexus-border pt-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-nexus-fg-muted">Progress</span>
          <span className="text-sm font-mono text-nexus-accent">{project.progress}%</span>
        </div>
        <div className="h-1.5 bg-nexus-bg-tertiary rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${project.progress}%` }}
            transition={{ type: 'spring', damping: 20, stiffness: 100 }}
            className="h-full rounded-full bg-nexus-accent"
          />
        </div>

        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="font-mono text-nexus-fg">{formatNumber(project.stars)}</div>
            <div className="text-xs text-nexus-fg-muted">Stars</div>
          </div>
          <div>
            <div className="font-mono text-nexus-fg">{project.deployments}</div>
            <div className="text-xs text-nexus-fg-muted">Deploys</div>
          </div>
          <div>
            <div className="font-mono text-nexus-fg">{project.issues}</div>
            <div className="text-xs text-nexus-fg-muted">Issues</div>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm text-nexus-fg-muted border-t border-nexus-border pt-3">
          <span className="font-mono">{new Date(project.lastUpdated).toLocaleDateString()}</span>
          <span>{project.contributors} contributors</span>
        </div>
      </div>
    </Card>
  )
}

const ProjectCardList = ({ project, onClick }: { project: Project; onClick: () => void }) => {
  const StatusIcon = statusIcons[project.status]

  return (
    <Card className="group cursor-pointer p-4 flex items-center gap-4" hover onClick={onClick}>
      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', `bg-[${STATUS_COLORS[project.status]}]/20 text-[${STATUS_COLORS[project.status]}]`)}>
        <StatusIcon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3">
          <h3 className="font-semibold text-nexus-fg group-hover:text-nexus-accent transition-colors">{project.name}</h3>
          <Badge variant={project.status === 'active' ? 'success' : project.status === 'beta' ? 'info' : 'warning'} className="text-xs">
            {STATUS_LABELS[project.status]}
          </Badge>
        </div>
        <p className="text-nexus-fg-secondary text-sm mt-1 truncate">{project.description}</p>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {project.technology.slice(0, 3).map(tech => (
            <Badge key={tech} variant="default" className="text-[10px]">{tech}</Badge>
          ))}
          {project.technology.length > 3 && (
            <Badge variant="default" className="text-[10px]">+{project.technology.length - 3}</Badge>
          )}
        </div>
      </div>
      <div className="flex items-center gap-6 text-sm text-nexus-fg-muted font-mono">
        <div className="flex items-center gap-1">
          <Star className="w-3 h-3" />
          <span>{formatNumber(project.stars)}</span>
        </div>
        <div className="flex items-center gap-1">
          <GitBranch className="w-3 h-3" />
          <span>{project.deployments}</span>
        </div>
        <div className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>{new Date(project.lastUpdated).toLocaleDateString()}</span>
        </div>
      </div>
      <div className="w-32">
        <div className="h-1.5 bg-nexus-bg-tertiary rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${project.progress}%` }}
            className="h-full rounded-full bg-nexus-accent"
          />
        </div>
        <div className="text-right text-xs font-mono text-nexus-accent mt-1">{project.progress}%</div>
      </div>
    </Card>
  )
}

export { Projects }