import { Component, Suspense, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment } from '@react-three/drei/core/Environment.js'
import * as T from 'three'
import { motion } from './motion'
import { previewSurfaces } from './Preview'
import { specimen } from './jewelry'

const links = 80
const path = new T.CatmullRomCurve3([
  [-10, -5.3, 5], [-2.4, -2.4, 5.9], [-.35, -1.65, 6], [.71, -1.06, 6.12],
  [1.22, -.04, 6.08], [1.69, .97, 5.83], [2.77, 2.52, 4.12], [5.65, 5.7, -.4],
  [6.6, 3.2, -6.6], [2.86, -.73, -10.8], [2, -.44, -15.5], [2, -.44, -20.1],
  [1.87, -.85, -23.6], [1.55, -2.8, -27.8], [2.48, -1.74, -30.12], [3.17, -.63, -30.57],
  [3.55, .91, -30.84], [4.19, 3.2, -32.4], [1, 4.8, -34.3], [-5.8, .91, -30.5],
  [-10, -4.6, -24.4], [-13, -7.3, -17.9], [-15.5, -8.7, -11.2], [-15.4, -8, -3.6],
].map(([x, y, z]) => new T.Vector3(x, y, z)), true)
path.arcLengthDivisions = 1600
path.updateArcLengths()

const silver = new T.Color('#e3e3e3')
const ruby = new T.Color('#ff2a3c')
const ice = new T.Color('rgb(80, 220, 255)')
const chassis = new T.Color('#060608')
const studio = import.meta.env.BASE_URL + 'studio_small_03_1k.hdr'
const unitY = new T.Vector3(0, 1, 0)
const unitZ = new T.Vector3(0, 0, 1)

function portalGeometry() {
  const shape = new T.Shape()
  shape.moveTo(-2.39, -2.78)
  shape.lineTo(2.40, -2.78)
  shape.lineTo(2.40, 2.38)
  shape.lineTo(1.92, 3.30)
  shape.lineTo(-2.39, 2.84)
  shape.closePath()
  const hole = new T.Path()
  hole.moveTo(-1.26, -1.78)
  hole.lineTo(-1.26, 1.73)
  hole.lineTo(1.26, 1.73)
  hole.lineTo(1.26, -1.78)
  hole.closePath()
  shape.holes.push(hole)
  return new T.ExtrudeGeometry(shape, { depth: 6.7, bevelEnabled: true, bevelSize: .11, bevelThickness: .16, bevelSegments: 2 })
}

function obsidianGrain() {
  const size = 96
  const data = new Uint8Array(size * size * 4)
  let seed = 925
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const crease = Math.abs(Math.sin(x * .21 + y * .48 + Math.sin(y * .13) * 2))
      const tone = 82 + (seed >>> 28) + (crease < .15 ? 39 : 0)
      const i = (y * size + x) * 4
      data.set([tone, tone, tone, 255], i)
    }
  }
  const texture = new T.DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.repeat.set(.34, .34)
  texture.needsUpdate = true
  return texture
}

function Portal() {
  const geometry = useMemo(portalGeometry, [])
  const grain = useMemo(obsidianGrain, [])
  const surface = useRef<T.MeshStandardMaterial>(null)
  useFrame(({ scene }) => {
    if (!surface.current || !scene.environment || surface.current.envMap) return
    surface.current.envMap = scene.environment
    surface.current.needsUpdate = true
  })
  return <group name="monolith" position={[2, 0, -20.5]}>
    <mesh geometry={geometry}>
      <meshStandardMaterial ref={surface} color="#131316" roughness={.51} metalness={.4} flatShading envMapIntensity={.22} bumpMap={grain} bumpScale={.065} />
    </mesh>
    {[.55, 1.8, 3.2, 4.6, 6].map((z, i) => <group key={z} position={[0, 0, z]}>
      <mesh position={[-1.22, 0, 0]}>
        <boxGeometry args={[.023, 3.24, .047]} />
        <meshBasicMaterial color={i >= 2 ? '#90212a' : '#22849a'} />
      </mesh>
      <mesh position={[0, 1.64, 0]}>
        <boxGeometry args={[2.45, .023, .047]} />
        <meshBasicMaterial color={i >= 2 ? '#90212a' : '#22849a'} />
      </mesh>
      <mesh position={[1.22, 0, 0]}>
        <boxGeometry args={[.023, 3.24, .047]} />
        <meshBasicMaterial color={i >= 2 ? '#90212a' : '#22849a'} />
      </mesh>
    </group>)}
    <pointLight color="#ff2a3c" intensity={7} distance={7} position={[.5, .3, 5.4]} />
    <pointLight color="#50dcff" intensity={5} distance={5} position={[-.25, .6, -.9]} />
  </group>
}

function useProductStage() {
  return useMemo(() => {
    const stage = new T.Scene()
    stage.background = new T.Color('#171719')
    const camera = new T.PerspectiveCamera(33, 1, .1, 20)
    camera.position.set(0, .04, 5.3)
    const key = new T.DirectionalLight('#ffffff', 2.1)
    key.position.set(-2, 4, 3)
    const rim = new T.DirectionalLight('#eceff8', 1.1)
    rim.position.set(3, -1, -3)
    stage.add(key, rim)
    return { stage, camera, models: new Map<string, T.Group>(), size: new T.Vector2() }
  }, [])
}

function StudioEnvironment() {
  const invalidate = useThree(state => state.invalidate)
  useLayoutEffect(() => { invalidate() }, [invalidate])
  return <Environment files={studio} environmentIntensity={1.2} />
}

function Play({ shell }: { shell: React.RefObject<HTMLDivElement | null> }) {
  const chain = useRef<T.InstancedMesh>(null)
  const metal = useRef<T.MeshStandardMaterial>(null)
  const light = useRef<T.DirectionalLight>(null)
  const invalidate = useThree(state => state.invalidate)
  useLayoutEffect(() => {
    motion.redraw = invalidate
    return () => { motion.redraw = () => {} }
  }, [invalidate])
  const stage = useProductStage()
  const rig = useMemo(() => ({
    transform: new T.Object3D(), tangent: new T.Vector3(), normal: new T.Vector3(), axis: new T.Vector3(), basis: new T.Matrix4(),
    point: new T.Vector3(), rotation: new T.Quaternion(), camera: new T.Vector3(0, 0, 10.1), at: new T.Vector3(), target: new T.Vector3(),
    color: new T.Color(), mx: 0, my: 0, lastOffset: NaN,
  }), [])

  useFrame(({ gl, scene, camera, size }, delta) => {
    if (!chain.current || !metal.current || !light.current) return
    const { transform, tangent, normal, axis, basis, point, rotation, color } = rig
    const step = Math.min(delta, .05)
    const ease = 1 - Math.exp(-step * 7)
    const reduced = motion.reduced
    const offset = reduced ? 0 : (motion.scroll / 11200) % 1
    rig.mx = T.MathUtils.lerp(rig.mx, reduced ? 0 : motion.x, ease)
    rig.my = T.MathUtils.lerp(rig.my, reduced ? 0 : motion.y, ease)
    const story = motion.story
    const drop = motion.drop
    const approach = T.MathUtils.smoothstep(story, .05, .74)
    const traversal = T.MathUtils.smoothstep(story, .74, .99)
    const exit = T.MathUtils.smoothstep(story, .88, 1)
    const mobile = size.width < 768
    const fade = 1 - .90 * T.MathUtils.smoothstep(traversal, .06, .34) * (1 - T.MathUtils.smoothstep(traversal, .72, 1))
    const after = T.MathUtils.smoothstep(story, .9, 1)
    const brightness = fade * (1 - after * .69 + drop * .69) * (1 - motion.faq * .90)
    if (shell.current) {
      shell.current.style.opacity = brightness.toFixed(3)
      if (scene.environment) shell.current.dataset.ready = 'true'
    }
    const portal = scene.getObjectByName('monolith')
    if (portal) portal.visible = story > .08
    const fog = scene.fog
    if (fog instanceof T.Fog) {
      fog.near = T.MathUtils.lerp(7, 13, approach)
      fog.far = T.MathUtils.lerp(19, 38, approach)
    }

    rig.target.set(
      T.MathUtils.lerp(mobile ? .38 : -.2, 2, approach) + rig.mx * .21 * (1 - traversal * .55),
      -.25 + rig.my * -.16,
      T.MathUtils.lerp(mobile ? 11.6 : 10.1, -9.3, approach) - traversal * 13.6 - drop * .9,
    )
    rig.at.set(
      T.MathUtils.lerp(mobile ? 1.62 : -.57, 2, T.MathUtils.smoothstep(story, .40, .72)) - exit * 2.7 + drop * 1.65,
      T.MathUtils.lerp(mobile ? .88 : .10, -.25, approach) - exit * .37 - drop * .45,
      rig.target.z - 10,
    )
    rig.camera.lerp(rig.target, reduced ? 1 : ease)
    if (!reduced && (rig.target.distanceToSquared(rig.camera) > .000025 ||
      Math.abs(rig.mx - motion.x) + Math.abs(rig.my - motion.y) > .005)) invalidate()
    camera.position.copy(rig.camera)
    camera.lookAt(rig.at)
    color.copy(silver).lerp(ruby, T.MathUtils.smoothstep(story, .14, .54)).lerp(ice, exit)
    metal.current.color.copy(silver).lerp(color, approach * .50)
    light.current.color.copy(color)
    light.current.intensity = T.MathUtils.lerp(3.1, 2.15, exit)

    if (rig.lastOffset !== offset) {
      for (let i = 0; i < links; i++) {
        const t = (i / links + offset) % 1
        path.getPointAt(t, point)
        path.getTangentAt(t, tangent)
        const reference = Math.abs(tangent.z) > .96 ? unitY : unitZ
        axis.crossVectors(tangent, reference).normalize()
        normal.crossVectors(axis, tangent).normalize()
        basis.makeBasis(axis, tangent, normal)
        transform.quaternion.setFromRotationMatrix(basis)
        rotation.setFromAxisAngle(unitY, .56 + (i % 2) * Math.PI / 2)
        transform.quaternion.multiply(rotation)
        transform.position.copy(point)
        transform.scale.set(.85, 1.6, .85)
        transform.updateMatrix()
        chain.current.setMatrixAt(i, transform.matrix)
      }
      chain.current.instanceMatrix.needsUpdate = true
      rig.lastOffset = offset
    }
    chain.current.position.set(rig.mx * .16, rig.my * -.13, 0)

    // Cards receive 2D copies before the final world render. All passes share this renderer.
    if (scene.environment) {
      stage.stage.environment = scene.environment
      const ratio = gl.getPixelRatio()
      const framebuffer = gl.getDrawingBufferSize(stage.size)
      for (const surface of previewSurfaces) {
        const { canvas, id, finish } = surface
        const rect = canvas.getBoundingClientRect()
        if (!rect.width || rect.bottom < 0 || rect.top > size.height) continue
        if (surface.hovering && !surface.manual && !reduced) {
          surface.yaw += step * .8
          invalidate()
        }
        const scale = Math.min(1.35, (framebuffer.x - 1) / rect.width, (framebuffer.y - 1) / rect.height)
        const width = Math.max(1, Math.round(rect.width * scale))
        const height = Math.max(1, Math.round(rect.height * scale))
        if (canvas.width === width && canvas.height === height &&
          surface.lastYaw === surface.yaw && surface.lastPitch === surface.pitch) continue
        const ctx = canvas.getContext('2d')
        if (!ctx) continue
        const key = id + finish
        let model = stage.models.get(key)
        if (!model) {
          model = new T.Group()
          model.add(specimen(id, finish))
          stage.models.set(key, model)
        }
        model.rotation.set(surface.pitch, surface.yaw, 0, 'XYZ')
        stage.stage.add(model)
        const viewWidth = (width + .01) / ratio
        const viewHeight = (height + .01) / ratio
        gl.setViewport(0, 0, viewWidth, viewHeight)
        gl.setScissor(0, 0, viewWidth, viewHeight)
        gl.setScissorTest(true)
        stage.camera.aspect = width / height
        stage.camera.fov = stage.camera.aspect < 1 ? 38 : 33
        stage.camera.updateProjectionMatrix()
        gl.render(stage.stage, stage.camera)
        if (canvas.width !== width) canvas.width = width
        if (canvas.height !== height) canvas.height = height
        ctx.drawImage(gl.domElement, 0, framebuffer.y - height, width, height, 0, 0, width, height)
        stage.stage.remove(model)
        surface.lastYaw = surface.yaw
        surface.lastPitch = surface.pitch
        canvas.dataset.ready = 'true'
      }
    }

    gl.setScissorTest(false)
    gl.setViewport(0, 0, size.width, size.height)
    gl.render(scene, camera)
  }, 1)

  return <>
    <fog attach="fog" args={[chassis, 12, 38]} />
    <Suspense fallback={null}><StudioEnvironment /></Suspense>
    <hemisphereLight args={['#eeeff0', '#131317', 1.1]} />
    <directionalLight ref={light} position={[4, 6, 8]} intensity={3.1} />
    <directionalLight position={[-6, -2, 4]} intensity={1.2} color="#c9cdd5" />
    <instancedMesh ref={chain} args={[undefined, undefined, links]} frustumCulled={false}>
      <torusGeometry args={[.5, .12, 24, 48]} />
      <meshStandardMaterial ref={metal} metalness={1} roughness={.15} envMapIntensity={1.55} />
    </instancedMesh>
    <Portal />
  </>
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

export default function World() {
  const shell = useRef<HTMLDivElement>(null)
  return <div ref={shell} className="world-webgl pointer-events-none fixed inset-0" aria-hidden="true">
    <SceneBoundary>
      <Canvas frameloop="demand" camera={{ fov: 43, near: .075, far: 70, position: [0, 0, 10.1] }} dpr={[1, 2]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }} fallback={null}>
        <Play shell={shell} />
      </Canvas>
    </SceneBoundary>
  </div>
}
