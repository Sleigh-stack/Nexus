'use client'

import * as React from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { shaderMaterial } from '@react-three/drei'
import { cn } from '@/lib/utils'
import { useNexusStore } from '@/store/nexusStore'

export type CoreState = 'idle' | 'thinking' | 'processing' | 'responding' | 'error' | 'online'

/* ------------------------------------------------------------------ */
/* Shader — breathing fbm displacement + fresnel rim + interior glow   */
/* ------------------------------------------------------------------ */

const coreVertex = `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uIntensity;

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n = dot(i, vec3(1.0, 57.0, 113.0));
    float u = dot(f, vec3(1.0, 57.0, 113.0));
    return mix(fract(sin(n) * 43758.5453), fract(sin(n + u) * 43758.5453), f.x);
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amplitude * noise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    vUv = uv;

    float displacement = fbm(position * 0.55 + uTime * 0.12) * uIntensity * 0.12;
    float pulse = sin(uTime * 1.8 + length(position) * 3.0) * 0.018 * uIntensity;
    vec3 newPosition = position + normal * (displacement + pulse);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
  }
`

const coreFragment = `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uGlow;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vPosition);
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.2);

    float rings = sin(length(vPosition) * 9.0 - uTime * 2.5) * 0.5 + 0.5;
    float band = smoothstep(0.35, 0.9, vUv.y) * 0.35;

    vec3 color = mix(uColorA, uColorB, rings * 0.55 + band);
    color += uGlow * fresnel * uIntensity * 1.8;
    float breathe = sin(uTime * 2.0) * 0.06 + 0.94;
    color *= breathe;

    float alpha = 0.72 + fresnel * uIntensity * 0.28;
    gl_FragColor = vec4(color, alpha);
  }
`

const CoreMaterial = shaderMaterial(
  {
    uTime: 0,
    uIntensity: 1,
    uColorA: new THREE.Color(0x06383a),
    uColorB: new THREE.Color(0x0b6e6a),
    uGlow: new THREE.Color(0x00d4aa),
  },
  coreVertex,
  coreFragment
)

/* ------------------------------------------------------------------ */
/* State → motion parameters (lerped every frame)                      */
/* ------------------------------------------------------------------ */

const STATE_PARAMS: Record<CoreState, { speed: number; intensity: number; colorA: string; colorB: string; glow: string }> = {
  idle: { speed: 0.35, intensity: 1.0, colorA: '#0a2e3a', colorB: '#0d5a6e', glow: '#00d4aa' },
  thinking: { speed: 1.0, intensity: 1.35, colorA: '#0a2647', colorB: '#1e4a8f', glow: '#3b82f6' },
  processing: { speed: 1.7, intensity: 1.6, colorA: '#0a1f45', colorB: '#2563eb', glow: '#60a5fa' },
  responding: { speed: 1.2, intensity: 1.45, colorA: '#0a3a2e', colorB: '#0d8a66', glow: '#00d4aa' },
  error: { speed: 0.5, intensity: 1.15, colorA: '#3a0a0a', colorB: '#7f1d1d', glow: '#ef4444' },
  online: { speed: 0.55, intensity: 1.1, colorA: '#0a2e3a', colorB: '#0d5a6e', glow: '#00d4aa' },
}

/* ------------------------------------------------------------------ */
/* The machine                                                         */
/* ------------------------------------------------------------------ */

const CORE_RADIUS = 1

interface MachineProps {
  state: CoreState
  size?: number
}

const CoreMachine = ({ state, size = 1 }: MachineProps) => {
  const material = React.useMemo(
    () => new CoreMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    []
  )
  const geometry = React.useMemo(() => new THREE.IcosahedronGeometry(CORE_RADIUS * size, 32), [size])

  // ── Layer 1: geometric cage (wireframe frame enclosing the core) ──────
  const cageGeo = React.useMemo(() => new THREE.IcosahedronGeometry(1.5 * size, 1), [size])
  const cageMat = React.useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#00d4aa'), wireframe: true, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }),
    []
  )

  // ── Layer 2: inner energy heart (bright additive nucleus) ─────────────
  const innerGeo = React.useMemo(() => new THREE.IcosahedronGeometry(0.44 * size, 4), [size])
  const innerMat = React.useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#a8f6e6'), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    []
  )
  const innerHaloGeo = React.useMemo(() => new THREE.SphereGeometry(0.78 * size, 24, 24), [size])
  const innerHaloMat = React.useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#00d4aa'), transparent: true, opacity: 0.08, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    []
  )

  // ── Layer 3: ambient halo field (slowly rotating particle shell) ──────
  const halo = React.useMemo(() => {
    const count = 220
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const r = (1.1 + Math.pow(Math.random(), 0.7) * 1.5) * size
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7
      positions[i * 3 + 2] = r * Math.cos(phi)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return g
  }, [size])
  const haloMat = React.useMemo(
    () => new THREE.PointsMaterial({ color: new THREE.Color('#5eead4'), size: 0.016, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }),
    []
  )

  const ringARef = React.useRef<THREE.Mesh>(null)
  const ringBRef = React.useRef<THREE.Mesh>(null)
  const coreRef = React.useRef<THREE.Mesh>(null)
  const glowRef = React.useRef<THREE.Mesh>(null)
  const cageRef = React.useRef<THREE.Mesh>(null)
  const innerRef = React.useRef<THREE.Mesh>(null)
  const innerHaloRef = React.useRef<THREE.Mesh>(null)
  const haloRef = React.useRef<THREE.Points>(null)

  const motesA = React.useMemo(() => {
    const count = 72
    const positions = new Float32Array(count * 3)
    const phases = new Float32Array(count)
    const radii = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      phases[i] = Math.random() * Math.PI * 2
      radii[i] = 1.5 + Math.random() * 0.08
    }
    return { count, positions, phases, radii }
  }, [])

  const motesB = React.useMemo(() => {
    const count = 48
    const positions = new Float32Array(count * 3)
    const phases = new Float32Array(count)
    const radii = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      phases[i] = Math.random() * Math.PI * 2
      radii[i] = 1.95 + Math.random() * 0.08
    }
    return { count, positions, phases, radii }
  }, [])

  const params = React.useRef({ speed: STATE_PARAMS.idle.speed, intensity: 1, glow: new THREE.Color('#00d4aa'), colorA: new THREE.Color('#0a2e3a'), colorB: new THREE.Color('#0d5a6e') })
  const target = React.useRef(params.current)

  React.useEffect(() => {
    const p = STATE_PARAMS[state]
    target.current = {
      speed: p.speed,
      intensity: p.intensity,
      glow: new THREE.Color(p.glow),
      colorA: new THREE.Color(p.colorA),
      colorB: new THREE.Color(p.colorB),
    }
  }, [state])

  const ringMatA = React.useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#00d4aa'), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), [])
  const ringMatB = React.useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#3b82f6'), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }), [])
  const ringGeoA = React.useMemo(() => new THREE.TorusGeometry(1.55 * size, 0.0035, 8, 128), [size])
  const ringGeoB = React.useMemo(() => new THREE.TorusGeometry(2.0 * size, 0.0025, 8, 128), [size])

  const motesGeoA = React.useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(motesA.positions, 3))
    return g
  }, [motesA])
  const motesGeoB = React.useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(motesB.positions, 3))
    return g
  }, [motesB])
  const motesMatA = React.useMemo(() => new THREE.PointsMaterial({ color: new THREE.Color('#7df5dc'), size: 0.028, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }), [])
  const motesMatB = React.useMemo(() => new THREE.PointsMaterial({ color: new THREE.Color('#93c5fd'), size: 0.022, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }), [])

  useFrame((stateFrame, delta) => {
    const t = stateFrame.clock.elapsedTime
    const cur = params.current
    const tar = target.current

    // Ease toward target state
    const k = 1 - Math.pow(0.001, delta)
    cur.speed += (tar.speed - cur.speed) * k
    cur.intensity += (tar.intensity - cur.intensity) * k
    cur.glow.lerp(tar.glow, k)
    cur.colorA.lerp(tar.colorA, k)
    cur.colorB.lerp(tar.colorB, k)

    // Shader uniforms
    material.uniforms.uTime.value = t
    material.uniforms.uIntensity.value = cur.intensity
    ;(material.uniforms.uGlow.value as THREE.Color).copy(cur.glow)
    ;(material.uniforms.uColorA.value as THREE.Color).copy(cur.colorA)
    ;(material.uniforms.uColorB.value as THREE.Color).copy(cur.colorB)

    // Rings counter-rotate
    if (ringARef.current) ringARef.current.rotation.z += delta * 0.18 * cur.speed
    if (ringBRef.current) ringBRef.current.rotation.z -= delta * 0.12 * cur.speed

    // Data motes orbit the rings
    const posA = motesA.positions
    const phaseA = motesA.phases
    const radA = motesA.radii
    for (let i = 0; i < motesA.count; i++) {
      const a = phaseA[i] + t * 0.9 * cur.speed
      posA[i * 3] = Math.cos(a) * radA[i]
      posA[i * 3 + 1] = Math.sin(a) * radA[i] * 0.32
      posA[i * 3 + 2] = Math.sin(a * 0.5) * 0.12
    }
    motesGeoA.attributes.position.needsUpdate = true

    const posB = motesB.positions
    const phaseB = motesB.phases
    const radB = motesB.radii
    for (let i = 0; i < motesB.count; i++) {
      const a = phaseB[i] - t * 0.6 * cur.speed
      posB[i * 3] = Math.cos(a) * radB[i]
      posB[i * 3 + 1] = Math.sin(a) * radB[i] * 0.28
      posB[i * 3 + 2] = Math.cos(a * 0.5) * 0.1
    }
    motesGeoB.attributes.position.needsUpdate = true

    // Core subtle breathing rotation
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.06 * cur.speed
      coreRef.current.rotation.x += delta * 0.02 * cur.speed
    }
    if (glowRef.current) {
      const s = 1 + Math.sin(t * 1.6) * 0.04 * cur.intensity
      glowRef.current.scale.setScalar(s)
    }

    // Cage counter-rotates against the core — faster when processing
    if (cageRef.current) {
      cageRef.current.rotation.y -= delta * 0.14 * cur.speed
      cageRef.current.rotation.z += delta * 0.05 * cur.speed
      cageRef.current.rotation.x = Math.sin(t * 0.25) * 0.12
    }

    // Inner heart pulses + reacts to state intensity
    if (innerRef.current) {
      const s = 1 + Math.sin(t * 2.4) * 0.09 * cur.intensity
      innerRef.current.scale.setScalar(s)
      innerRef.current.rotation.y += delta * 0.4 * cur.speed
    }
    if (innerHaloRef.current) {
      const s = 1 + Math.sin(t * 2.4 + 1.2) * 0.14 * cur.intensity
      innerHaloRef.current.scale.setScalar(s)
    }

    // Halo field drifts with system activity
    if (haloRef.current) {
      haloRef.current.rotation.y += delta * 0.03 * cur.speed
      haloRef.current.rotation.x += delta * 0.012 * cur.speed
    }

    // Frame + halo tint follows state
    ;(cageMat.color as THREE.Color).lerp(cur.glow, k * 0.5)
    ;(haloMat.color as THREE.Color).lerp(cur.glow, k * 0.5)
    ;(innerMat.color as THREE.Color).lerp(cur.glow, k * 0.4)

    // Rings tint follows state
    ;(ringMatA.color as THREE.Color).lerp(cur.glow, k * 0.6)
    ;(ringMatB.color as THREE.Color).lerp(cur.glow, k * 0.6)
  })

  React.useEffect(() => {
    return () => {
      geometry.dispose()
      material.dispose()
      ringGeoA.dispose()
      ringGeoB.dispose()
      ringMatA.dispose()
      ringMatB.dispose()
      motesGeoA.dispose()
      motesGeoB.dispose()
      motesMatA.dispose()
      motesMatB.dispose()
      cageGeo.dispose()
      cageMat.dispose()
      innerGeo.dispose()
      innerMat.dispose()
      innerHaloGeo.dispose()
      innerHaloMat.dispose()
      halo.dispose()
      haloMat.dispose()
    }
  }, [geometry, material, ringGeoA, ringGeoB, ringMatA, ringMatB, motesGeoA, motesGeoB, motesMatA, motesMatB, cageGeo, cageMat, innerGeo, innerMat, innerHaloGeo, innerHaloMat, halo, haloMat])

  return (
    <group>
      {/* Core */}
      <mesh ref={coreRef} geometry={geometry}>
        <primitive object={material} attach="material" />
      </mesh>

      {/* Soft inner glow shell */}
      <mesh ref={glowRef} geometry={new THREE.SphereGeometry(CORE_RADIUS * size * 1.12, 32, 32)}>
        <meshBasicMaterial color={new THREE.Color('#00d4aa')} transparent opacity={0.06} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>

      {/* Geometric cage frame */}
      <mesh ref={cageRef} geometry={cageGeo} material={cageMat} />

      {/* Inner energy heart */}
      <mesh ref={innerRef} geometry={innerGeo} material={innerMat} />
      <mesh ref={innerHaloRef} geometry={innerHaloGeo} material={innerHaloMat} />

      {/* Ambient halo field */}
      <points ref={haloRef} geometry={halo} material={haloMat} />

      {/* Orbital rings */}
      <mesh ref={ringARef} geometry={ringGeoA} material={ringMatA} rotation={[1.15, 0.4, 0]} />
      <mesh ref={ringBRef} geometry={ringGeoB} material={ringMatB} rotation={[0.9, -0.55, 0.4]} />

      {/* Data motes */}
      <points geometry={motesGeoA} material={motesMatA} rotation={[1.15, 0.4, 0]} />
      <points geometry={motesGeoB} material={motesMatB} rotation={[0.9, -0.55, 0.4]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Camera rig — slow drift + pointer parallax                          */
/* ------------------------------------------------------------------ */

const Rig = ({ children, offsetX = 0 }: { children: React.ReactNode; offsetX?: number }) => {
  const { camera, pointer } = useThree()
  const groupRef = React.useRef<THREE.Group>(null)
  const reducedMotion = useNexusStore((s) => s.reducedMotion)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    // Very slow orbital drift around the composed offset
    const driftX = Math.sin(t * 0.12) * 0.15
    const driftY = Math.cos(t * 0.1) * 0.1
    const targetX = offsetX + pointer.x * 0.4 + driftX
    const targetY = -pointer.y * 0.3 + driftY
    camera.position.x += (targetX - camera.position.x) * (reducedMotion ? 0.02 : 0.05)
    camera.position.y += (targetY - camera.position.y) * (reducedMotion ? 0.02 : 0.05)
    camera.lookAt(0, 0, 0)
    if (groupRef.current) {
      groupRef.current.rotation.y += (pointer.x * 0.05 - groupRef.current.rotation.y) * 0.03
      groupRef.current.rotation.x += (-pointer.y * 0.035 - groupRef.current.rotation.x) * 0.03
    }
  })

  return <group ref={groupRef}>{children}</group>
}

/* ------------------------------------------------------------------ */

interface NexusCoreProps {
  className?: string
  state?: CoreState
  size?: number
  offsetX?: number
}

const NexusCore = ({ className, state = 'idle', size = 1, offsetX = 0 }: NexusCoreProps) => {
  return (
    <Canvas
      className={cn('w-full h-full', className)}
      camera={{ position: [offsetX, 0, 4.6], fov: 45 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      dpr={[1, 1.75]}
      style={{ touchAction: 'none' }}
    >
      <color attach="background" args={['#04040c']} />
      <fog attach="fog" args={['#04040c', 6, 16]} />
      <ambientLight intensity={0.35} color="#8ec8ff" />
      <pointLight position={[4, 3, 4]} intensity={22} color="#3b82f6" decay={2} />
      <pointLight position={[-4, -2, -3]} intensity={12} color="#00d4aa" decay={2} />

      <Rig offsetX={offsetX}>
        <CoreMachine state={state} size={size} />
      </Rig>
    </Canvas>
  )
}

export { NexusCore }
