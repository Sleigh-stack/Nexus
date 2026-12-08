'use client'

import * as React from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import { cn } from '@/lib/utils'
import { useNexusStore } from '@/store/nexusStore'
import type { NodeData } from '@/types'

const nodes: NodeData[] = [
  { id: 'core', label: 'AI Core', type: 'core', position: { x: 0, y: 0, z: 0 }, connections: ['projects', 'github', 'deployments', 'analytics', 'knowledge', 'automation'], metadata: { status: 'online', load: 23 } },
  { id: 'projects', label: 'Projects', type: 'project', position: { x: -3.5, y: 2, z: -1 }, connections: ['core', 'github', 'deployments'], metadata: { count: 6, active: 4 } },
  { id: 'github', label: 'GitHub', type: 'external', position: { x: 3.5, y: 2, z: -1 }, connections: ['core', 'projects', 'deployments'], metadata: { repos: 42, stars: 12000 } },
  { id: 'deployments', label: 'Deployments', type: 'service', position: { x: -3.5, y: -2, z: -1 }, connections: ['core', 'projects', 'github', 'analytics'], metadata: { total: 589, success: 98.2 } },
  { id: 'analytics', label: 'Analytics', type: 'service', position: { x: 3.5, y: -2, z: -1 }, connections: ['core', 'deployments', 'knowledge'], metadata: { events: '2.4M', latency: '12ms' } },
  { id: 'knowledge', label: 'Knowledge', type: 'service', position: { x: 0, y: 0, z: 3 }, connections: ['core', 'analytics', 'automation'], metadata: { docs: 15420, vectors: '8.7M' } },
  { id: 'automation', label: 'Automation', type: 'service', position: { x: 0, y: 0, z: -3 }, connections: ['core', 'knowledge', 'projects'], metadata: { workflows: 47, runs: '12.3K' } },
]

const nodeColors = {
  core: '#00d4aa',
  project: '#a855f7',
  service: '#3b82f6',
  external: '#f59e0b',
}

const nodeSizes = {
  core: 0.6,
  project: 0.4,
  service: 0.35,
  external: 0.35,
}

const SystemNode = ({ node, isHovered, onHover, onClick }: { node: NodeData; isHovered: boolean; onHover: (id: string, hover: boolean) => void; onClick: (id: string) => void }) => {
  const meshRef = React.useRef<THREE.Mesh>(null)
  const [scale, setScale] = React.useState(1)
  const color = nodeColors[node.type]
  const size = nodeSizes[node.type]

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.005
      const targetScale = isHovered ? 1.3 : 1
      setScale(prev => prev + (targetScale - prev) * 0.1)
    }
  })

  const handlePointerOver = () => onHover(node.id, true)
  const handlePointerOut = () => onHover(node.id, false)
  const handleClick = () => onClick(node.id)

  return (
    <group
      position={[node.position.x, node.position.y, node.position.z]}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
      scale={scale}
    >
      <mesh ref={meshRef} geometry={new THREE.IcosahedronGeometry(size, 16)}>
        <meshStandardMaterial
          color={color}
          transparent
          opacity={0.9}
          emissive={color}
          emissiveIntensity={isHovered ? 0.5 : 0.2}
          roughness={0.3}
          metalness={0.7}
        />
      </mesh>

      <mesh geometry={new THREE.SphereGeometry(size * 1.3, 32, 32)}>
        <meshBasicMaterial
          color={color}
          transparent
          opacity={isHovered ? 0.15 : 0.05}
          side={THREE.BackSide}
        />
      </mesh>

      <Html
        transform
        wrapperClass="pointer-events-none"
        position={[0, -size - 0.3, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <div className={`text-center transition-all duration-300 ${isHovered ? 'scale-110' : ''}`}>
          <div className="font-medium text-sm text-nexus-fg whitespace-nowrap">{node.label}</div>
          <div className="font-mono text-xs text-nexus-fg-muted whitespace-nowrap">{node.type.toUpperCase()}</div>
        </div>
      </Html>
    </group>
  )
}

const SystemConnection = ({ start, end, color, active }: { start: THREE.Vector3; end: THREE.Vector3; color: string; active: boolean }) => {
  const lineRef = React.useRef<React.ComponentRef<typeof Line>>(null)

  useFrame((_, delta) => {
    const material = lineRef.current?.material as { dashOffset?: number; opacity?: number } | null | undefined
    if (!material) return
    // Idle links carry a slow data-flow; hovering accelerates the stream.
    material.dashOffset = (material.dashOffset ?? 0) - delta * (active ? 2.4 : 0.35)
    const targetOpacity = active ? 0.9 : 0.3
    const current = material.opacity ?? 0.3
    material.opacity = current + (targetOpacity - current) * 0.12
  })

  return (
    <Line
      ref={lineRef}
      points={[start, end]}
      color={color}
      lineWidth={active ? 2 : 1}
      dashed={active}
      dashSize={0.2}
      gapSize={0.1}
      transparent
      opacity={active ? 0.8 : 0.3}
      depthWrite={false}
    />
  )
}

const SystemVisualizationInner = ({ onHoverChange }: { onHoverChange: (id: string | null) => void }) => {
  const [hoveredNode, setHoveredNode] = React.useState<string | null>(null)
  const [selectedNode, setSelectedNode] = React.useState<string | null>(null)
  const [connections, setConnections] = React.useState<{ start: THREE.Vector3; end: THREE.Vector3; color: string; active: boolean }[]>([])

  React.useEffect(() => {
    const conns: { start: THREE.Vector3; end: THREE.Vector3; color: string; active: boolean }[] = []
    nodes.forEach(node => {
      const start = new THREE.Vector3(node.position.x, node.position.y, node.position.z)
      node.connections.forEach(connId => {
        const target = nodes.find(n => n.id === connId)
        if (target) {
          const end = new THREE.Vector3(target.position.x, target.position.y, target.position.z)
          if (start.x < end.x || (start.x === end.x && start.y < end.y)) {
            const isActive = hoveredNode === node.id || hoveredNode === connId
            conns.push({
              start,
              end,
              color: nodeColors[node.type as keyof typeof nodeColors],
              active: isActive,
            })
          }
        }
      })
    })
    setConnections(conns)
  }, [hoveredNode])

  const handleHover = (id: string, hover: boolean) => {
    const next = hover ? id : null
    setHoveredNode(next)
    onHoverChange(next)
  }

  const handleClick = (id: string) => {
    setSelectedNode(id === selectedNode ? null : id)
  }

  return (
    <group>
      {connections.map((conn, i) => (
        <SystemConnection key={i} {...conn} />
      ))}

      {nodes.map(node => (
        <SystemNode
          key={node.id}
          node={node}
          isHovered={hoveredNode === node.id}
          onHover={handleHover}
          onClick={handleClick}
        />
      ))}

      <Html
        transform
        wrapperClass="pointer-events-none"
        position={[0, -4.5, 0]}
        style={{ pointerEvents: 'none' }}
      >
        {selectedNode && (
          <div className="glass-strong rounded-xl p-4 min-w-[200px] text-center animate-in animate-fade-in">
            <div className="font-semibold text-nexus-fg mb-2">{nodes.find(n => n.id === selectedNode)?.label}</div>
            <div className="text-sm text-nexus-fg-secondary space-y-1">
              {Object.entries(nodes.find(n => n.id === selectedNode)?.metadata || {}).map(([key, value]) => (
                <div key={key} className="flex justify-between gap-4">
                  <span className="text-nexus-fg-muted capitalize">{key}</span>
                  <span className="font-mono text-nexus-fg">{String(value)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Html>
    </group>
  )
}

interface SystemVisualizationProps {
  className?: string
}

/* Cursor-reactive parallax + hover focus: the camera drifts toward the pointer
   and gently moves toward the hovered node so it settles near center. */
const Rig = ({ children, focus }: { children: React.ReactNode; focus: string | null }) => {
  const { camera, pointer } = useThree()
  const groupRef = React.useRef<THREE.Group>(null)
  const reducedMotion = useNexusStore((s) => s.reducedMotion)
  const focusPos = React.useMemo(() => new THREE.Vector3(0, 0, 0), [])
  const lookAt = React.useMemo(() => new THREE.Vector3(0, 0, 0), [])

  useFrame(() => {
    if (reducedMotion) return

    const targetNode = focus ? nodes.find((n) => n.id === focus) : null
    if (targetNode) {
      focusPos.set(targetNode.position.x, targetNode.position.y, targetNode.position.z)
    } else {
      focusPos.set(0, 0, 0)
    }

    lookAt.lerp(focusPos, 0.045)

    camera.position.x += (pointer.x * 0.7 + lookAt.x * 0.55 - camera.position.x) * 0.04
    camera.position.y += (-pointer.y * 0.5 + lookAt.y * 0.55 - camera.position.y) * 0.04
    camera.lookAt(lookAt.x, lookAt.y, 0)

    if (groupRef.current) {
      groupRef.current.rotation.y += (pointer.x * 0.05 - groupRef.current.rotation.y) * 0.03
      groupRef.current.rotation.x += (-pointer.y * 0.035 - groupRef.current.rotation.x) * 0.03
    }
  })

  return <group ref={groupRef}>{children}</group>
}

const SystemVisualization = ({ className }: SystemVisualizationProps) => {
  const [hoveredNode, setHoveredNode] = React.useState<string | null>(null)

  return (
    <Canvas
      className={cn('w-full h-full', className)}
      camera={{ position: [0, 0, 8], fov: 50 }}
      gl={{ antialias: true, alpha: true }}
      style={{ touchAction: 'none' }}
    >
      <ambientLight intensity={0.4} color="#00d4aa" />
      <directionalLight position={[10, 10, 10]} intensity={1} color="#ffffff" />
      <pointLight position={[-5, 5, 5]} intensity={0.5} color="#00d4aa" decay={2} />
      <pointLight position={[5, -5, -5]} intensity={0.3} color="#a855f7" decay={2} />

      <Rig focus={hoveredNode}>
        <SystemVisualizationInner onHoverChange={setHoveredNode} />
      </Rig>
    </Canvas>
  )
}

export { SystemVisualization }