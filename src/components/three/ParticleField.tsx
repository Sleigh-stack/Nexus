'use client'

import * as React from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useNexusStore } from '@/store/nexusStore'

/* Soft circular sprite so particles read as glowing dust, not square pixels. */
function makeSpriteTexture(): THREE.Texture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

const ParticleFieldInner = ({ count = 500, speed = 0.1 }: { count?: number; speed?: number }) => {
  const pointsRef = React.useRef<THREE.Points | null>(null)
  const [points, setPoints] = React.useState<THREE.Points | null>(null)
  const reducedMotion = useNexusStore((s) => s.reducedMotion)
  const sprite = React.useMemo(() => makeSpriteTexture(), [])

  React.useEffect(() => {
    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const velocities = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const alphas = new Float32Array(count)
    const colors = new Float32Array(count * 3)

    for (let i = 0; i < count; i++) {
      const radius = 5 + Math.random() * 10
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta)
      positions[i * 3 + 2] = radius * Math.cos(phi)

      velocities[i * 3] = (Math.random() - 0.5) * 0.001
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.001
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.001

      sizes[i] = Math.random() * 2 + 0.5
      alphas[i] = Math.random() * 0.5 + 0.1

      const colorChoice = Math.random()
      if (colorChoice < 0.5) {
        colors[i * 3] = 0
        colors[i * 3 + 1] = 0.83
        colors[i * 3 + 2] = 0.67
      } else if (colorChoice < 0.75) {
        colors[i * 3] = 0.66
        colors[i * 3 + 1] = 0.33
        colors[i * 3 + 2] = 0.97
      } else {
        colors[i * 3] = 0.23
        colors[i * 3 + 1] = 0.51
        colors[i * 3 + 2] = 0.96
      }
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3))
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1))
    geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    const material = new THREE.PointsMaterial({
      size: 0.09,
      map: sprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    const points = new THREE.Points(geometry, material)
    pointsRef.current = points
    setPoints(points)

    return () => {
      geometry.dispose()
      material.dispose()
    }
  }, [count, sprite])

  useFrame((_, delta) => {
    if (reducedMotion || !pointsRef.current) return

    const positions = pointsRef.current.geometry.attributes.position.array as Float32Array
    const velocities = pointsRef.current.geometry.attributes.velocity.array as Float32Array

    for (let i = 0; i < count; i++) {
      positions[i * 3] += velocities[i * 3] * delta * 60 * speed
      positions[i * 3 + 1] += velocities[i * 3 + 1] * delta * 60 * speed
      positions[i * 3 + 2] += velocities[i * 3 + 2] * delta * 60 * speed

      const x = positions[i * 3]
      const y = positions[i * 3 + 1]
      const dist = Math.sqrt(x * x + y * y + positions[i * 3 + 2] * positions[i * 3 + 2])

      if (dist > 15) {
        positions[i * 3] *= 0.95
        positions[i * 3 + 1] *= 0.95
        positions[i * 3 + 2] *= 0.95
      }
    }

    pointsRef.current.geometry.attributes.position.needsUpdate = true
    pointsRef.current.rotation.y += delta * 0.005 * speed
  })

  return points ? <primitive object={points} /> : null
}

interface ParticleFieldProps {
  count?: number
  speed?: number
}

/* Subtle depth parallax: the camera drifts toward the pointer so the field
   feels dimensional rather than flat. Skipped for reduced motion. */
const Rig = () => {
  const { camera, pointer } = useThree()
  const reducedMotion = useNexusStore((s) => s.reducedMotion)

  useFrame(() => {
    if (reducedMotion) return
    camera.position.x += (pointer.x * 0.9 - camera.position.x) * 0.03
    camera.position.y += (-pointer.y * 0.6 - camera.position.y) * 0.03
    camera.lookAt(0, 0, 0)
  })

  return null
}

const ParticleField = ({ count = 500, speed = 0.1 }: ParticleFieldProps) => {
  return (
    <Canvas
      style={{
        // Inline styles are required here: R3F's wrapper hard-codes
        // `position: relative; width: 100%; height: 100%` and inline styles
        // beat any className. Without `position: fixed` the canvas band
        // pushes the whole app down by its own height.
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: -10,
        pointerEvents: 'none',
      }}
      camera={{ position: [0, 0, 10], fov: 60 }}
      gl={{ antialias: true, alpha: true }}
    >
      <Rig />
      <ParticleFieldInner count={count} speed={speed} />
    </Canvas>
  )
}

export { ParticleField }