'use client'

import * as React from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, shaderMaterial } from '@react-three/drei'
import { cn } from '@/lib/utils'
import { useNexusStore } from '@/store/nexusStore'

const vertexShader = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosition;
  uniform float uTime;
  uniform float uIntensity;

  #define PI 3.14159265359

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n = dot(i, vec3(1.0, 57.0, 113.0));
    float u = dot(f, vec3(1.0, 57.0, 113.0));
    return mix(
      fract(sin(n) * 43758.5453),
      fract(sin(n + u) * 43758.5453),
      f.x
    );
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;

    float displacement = fbm(position * 0.5 + uTime * 0.1) * uIntensity * 0.15;
    float pulse = sin(uTime * 2.0 + length(position) * 3.0) * 0.02 * uIntensity;

    vec3 newPosition = position + normal * (displacement + pulse);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
  }
`

const fragmentShader = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosition;
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uGlowColor;

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n = dot(i, vec3(1.0, 57.0, 113.0));
    float u = dot(f, vec3(1.0, 57.0, 113.0));
    return mix(
      fract(sin(n) * 43758.5453),
      fract(sin(n + u) * 43758.5453),
      f.x
    );
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 viewDir = normalize(-vPosition);
    float fresnel = pow(1.0 - dot(vNormal, viewDir), 2.0);

    float pattern = fbm(vPosition * 0.8 + uTime * 0.15);
    float rings = sin(length(vPosition) * 10.0 - uTime * 3.0) * 0.5 + 0.5;

    vec3 color = mix(uColor1, uColor2, pattern * 0.5 + rings * 0.5);

    float glow = fresnel * uIntensity * 2.0;
    color += uGlowColor * glow;

    float pulse = sin(uTime * 3.0) * 0.1 + 0.9;
    color *= pulse;

    gl_FragColor = vec4(color, 0.7 + glow * 0.3);
  }
`

const NeuralCoreMaterial = shaderMaterial(
  {
    uTime: 0,
    uIntensity: 1,
    uColor1: new THREE.Color(0x003d33),
    uColor2: new THREE.Color(0x006b55),
    uGlowColor: new THREE.Color(0x00d4aa),
  },
  vertexShader,
  fragmentShader
)

const NeuralCoreInner = ({ intensity = 1 }: { intensity?: number }) => {
  const { scene } = useThree()
  const particlesRef = React.useRef<THREE.Points | null>(null)
  const [intensityState, setIntensityState] = React.useState(intensity)
  const aiStatus = useNexusStore((s) => s.aiStatus)

  const material = React.useMemo(
    () =>
      new NeuralCoreMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    []
  )

  const geometry = React.useMemo(() => new THREE.IcosahedronGeometry(1, 64), [])

  React.useEffect(() => {
    setIntensityState(intensity)
  }, [intensity])

  React.useEffect(() => {
    const targetIntensity = aiStatus === 'processing' || aiStatus === 'thinking' ? 1.5 : aiStatus === 'responding' ? 1.2 : 1
    const duration = 1000
    const start = intensityState
    const startTime = Date.now()

    const animate = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setIntensityState(start + (targetIntensity - start) * eased)
      if (progress < 1) requestAnimationFrame(animate)
    }
    animate()
  }, [aiStatus, intensityState])

  useFrame((state, delta) => {
    material.uniforms.uTime.value = state.clock.getElapsedTime()
    material.uniforms.uIntensity.value = intensityState

    if (particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.05
      particlesRef.current.rotation.x += delta * 0.02
    }
  })

  React.useEffect(() => {
    const shellGeometry = new THREE.IcosahedronGeometry(1.2, 32)
    const positions = shellGeometry.attributes.position.array
    const particleCount = positions.length / 3

    const particlesGeometry = new THREE.BufferGeometry()
    const particlePositions = new Float32Array(particleCount * 3)
    const particleSizes = new Float32Array(particleCount)
    const particleAlphas = new Float32Array(particleCount)

    for (let i = 0; i < particleCount; i++) {
      const x = positions[i * 3]
      const y = positions[i * 3 + 1]
      const z = positions[i * 3 + 2]

      particlePositions[i * 3] = x * 1.3
      particlePositions[i * 3 + 1] = y * 1.3
      particlePositions[i * 3 + 2] = z * 1.3
      particleSizes[i] = Math.random() * 2 + 1
      particleAlphas[i] = Math.random() * 0.5 + 0.2
    }

    particlesGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3))
    particlesGeometry.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1))
    particlesGeometry.setAttribute('alpha', new THREE.BufferAttribute(particleAlphas, 1))

    const particlesMaterial = new THREE.PointsMaterial({
      size: 0.02,
      vertexColors: false,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: new THREE.Color(0x00d4aa),
      sizeAttenuation: true,
    })

    const particles = new THREE.Points(particlesGeometry, particlesMaterial)
    particlesRef.current = particles
    scene.add(particles)

    return () => {
      scene.remove(particles)
      shellGeometry.dispose()
      particlesGeometry.dispose()
      particlesMaterial.dispose()
    }
  }, [scene])

  return (
    <group>
      <mesh geometry={geometry}>
        <primitive object={material} attach="material" />
      </mesh>

      <mesh geometry={new THREE.SphereGeometry(1.15, 64, 64)}>
        <meshBasicMaterial
          color={0x00d4aa}
          transparent
          opacity={0.05}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  )
}

interface NeuralCoreProps {
  className?: string
  intensity?: number
}

/* Cursor-reactive parallax rig: the camera drifts toward the pointer and the
   core gently counter-rotates, giving the object real depth. Disabled for
   reduced-motion users. */
const Rig = () => {
  const { camera, pointer } = useThree()
  const reducedMotion = useNexusStore((s) => s.reducedMotion)

  useFrame(() => {
    if (reducedMotion) return
    camera.position.x += (pointer.x * 0.35 - camera.position.x) * 0.045
    camera.position.y += (-pointer.y * 0.25 - camera.position.y) * 0.045
    camera.lookAt(0, 0, 0)
  })

  return null
}

const NeuralCore = ({ className, intensity = 1 }: NeuralCoreProps) => {
  const { aiStatus } = useNexusStore()

  return (
    <Canvas
      className={cn('w-full h-full', className)}
      camera={{ position: [0, 0, 4], fov: 45 }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false }}
      style={{ touchAction: 'none' }}
    >
      <color attach="background" args={['#030307']} />
      <fog attach="fog" args={['#030307', 5, 15]} />

      <ambientLight intensity={0.5} color="#00d4aa" />
      <directionalLight position={[5, 5, 5]} intensity={1} color="#ffffff" />
      <pointLight position={[-3, 2, 3]} intensity={0.5} color="#00d4aa" decay={2} />

      <Rig />
      <NeuralCoreInner intensity={intensity} />

      <Html
        transform
        wrapperClass="pointer-events-none"
        position={[0, -2.2, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <div className="text-center">
          <div className={`font-mono text-xs tracking-widest uppercase transition-colors duration-500 ${
            aiStatus === 'idle' ? 'text-nexus-fg-muted' :
            aiStatus === 'thinking' ? 'text-nexus-accent animate-pulse' :
            aiStatus === 'processing' ? 'text-nexus-warning animate-pulse' :
            'text-nexus-blue'
          }`}>
            {aiStatus.toUpperCase()}
          </div>
        </div>
      </Html>
    </Canvas>
  )
}

export { NeuralCore }