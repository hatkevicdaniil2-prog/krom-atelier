import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Finish } from './catalog'

const TAU = Math.PI * 2

function outline(points: readonly (readonly [number, number])[]) {
  const shape = new T.Shape()
  points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y))
  shape.closePath()
  return shape
}

function extrude(shape: T.Shape, depth: number, bevel: number) {
  return new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 30,
  }).translate(0, 0, -depth / 2)
}

function capsule(width: number, length: number, wire: number) {
  const bend = width / 2 - wire
  const shoulder = length / 2 - width / 2
  const points = []
  for (let i = 0; i < 13; i++) {
    const a = i * Math.PI / 12
    points.push(new T.Vector3(Math.cos(a) * bend, shoulder + Math.sin(a) * bend, 0))
  }
  for (let i = 0; i < 13; i++) {
    const a = Math.PI + i * Math.PI / 12
    points.push(new T.Vector3(Math.cos(a) * bend, -shoulder + Math.sin(a) * bend, 0))
  }
  return new T.TubeGeometry(new T.CatmullRomCurve3(points, true, 'centripetal'), 52, wire, 12, true)
}

function beveledLink(width: number, height: number, depth: number, edge: number) {
  const x = width / 2
  const y = height / 2
  const shape = outline([[-x, -y + edge], [-x + edge, -y], [x - edge, -y], [x, -y + edge],
    [x, y - edge], [x - edge, y], [-x + edge, y], [-x, y - edge]])
  const hole = new T.Path()
  hole.absellipse(0, 0, x * .58, y * .70, 0, TAU, true, 0)
  shape.holes.push(hole)
  return extrude(shape, depth, .024)
}

// Each pair of adjacent profiles forms a band with its own machined edge.
function shank(profile: readonly (readonly [number, number])[], silhouette: (angle: number, blend: number) => [number, number]) {
  const steps = 80
  const vertices: number[] = []
  const indices: number[] = []
  for (let edge = 0; edge < profile.length; edge++) {
    const base = vertices.length / 3
    for (let i = 0; i <= steps; i++) {
      const t = (i % steps) / steps * TAU
      for (const [radius, side] of [profile[edge], profile[(edge + 1) % profile.length]]) {
        const [r, width] = silhouette(t, radius)
        vertices.push(Math.cos(t) * r, Math.sin(t) * r, width * side)
      }
      if (i < steps) {
        const a = base + i * 2
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

const cut = [[0, -.77], [.14, -1], [.82, -1], [1, -.65], [1, .65], [.82, 1], [.14, 1], [0, .77]] as const

function fit(group: T.Group, rotation: [number, number, number], span: number) {
  const box = new T.Box3().setFromObject(group)
  const size = box.getSize(new T.Vector3())
  group.position.copy(box.getCenter(new T.Vector3()).negate())
  const posed = new T.Group()
  posed.add(group)
  posed.rotation.set(...rotation)
  posed.scale.setScalar(span / Math.max(size.x, size.y, size.z))
  return posed
}

export function specimen(id: string, finish: Finish) {
  const group = new T.Group()
  const oxidized = finish === 'Чернение'
  const metal = new T.MeshStandardMaterial({ color: oxidized ? '#747476' : '#f5f2ee', roughness: oxidized ? .32 : .19, metalness: 1, side: T.DoubleSide })
  const satin = new T.MeshStandardMaterial({ color: oxidized ? '#535256' : '#aaa9aa', roughness: .36, metalness: .93, side: T.DoubleSide })
  const dark = new T.MeshStandardMaterial({ color: '#262529', roughness: .43, metalness: .75 })
  const cordMaterial = new T.MeshStandardMaterial({ color: '#151416', roughness: .83 })

  function part(geometry: T.BufferGeometry, x = 0, y = 0, z = 0, material: T.Material = metal) {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    group.add(mesh)
    return mesh
  }

  if (id === 'signet') {
    // The widened shoulders and flat crown are part of the shank itself.
    part(shank(cut, (a, r) => {
      const top = Math.max(0, Math.sin(a))
      const outside = Math.min(.95 + .37 * top ** 3, 1.16 / Math.max(.12, top))
      return [T.MathUtils.lerp(.65, outside, r), .175 + .245 * top ** 2]
    }))
    const face = part(new RoundedBoxGeometry(1.05, .09, .76, 4, .041), 0, 1.15, 0, satin)
    face.scale.x = 1.08
    for (const sign of [-1, 1]) {
      part(new RoundedBoxGeometry(.65, .025, .04, 2, .009), .04 * sign, 1.199, .17 * sign, dark).rotation.y = .3
    }
    return fit(group, [.52, -.34, -.24], 2.38)
  }

  if (id === 'orbit') {
    const ribbon = shank(cut, (a, r) => [.59 + r * (.19 + .025 * Math.cos(a * 2)), .12 + .037 * Math.sin(a) ** 2])
    const shaped = shank(cut, (a, r) => [.59 + r * .17, .082 + .03 * Math.cos(a * 2) ** 2])
    part(ribbon, -.23, 0, 0).rotation.set(.23, -.36, .51)
    part(shaped, .23, .05, -.04, satin).rotation.set(-.42, .51, -.51)
    part(new T.TorusGeometry(.61, .016, 10, 52), .23, .05, -.04, dark).rotation.set(-.42, .51, -.51)
    return fit(group, [.32, -.27, -.16], 2.46)
  }

  if (id === 'hex') {
    const shape = outline([[-.56, -.88], [.58, -.88], [1.04, -.04], [.51, .91], [-.50, .91], [-1.02, .02]])
    const hole = new T.Path()
    hole.absarc(0, 0, .64, 0, TAU, true)
    shape.holes.push(hole)
    part(extrude(shape, .48, .083))
    const panel = part(new RoundedBoxGeometry(.8, .075, .38, 3, .027), 0, .96, 0, satin)
    panel.rotation.z = .025
    for (const x of [-.23, -.07, .09, .25]) {
      part(new RoundedBoxGeometry(.068, .013, .26, 2, .006), x, 1.001, 0, dark).rotation.y = -.32
    }
    return fit(group, [.49, -.48, .27], 2.34)
  }

  if (id === 'anchor' || id === 'blade') {
    const anchor = id === 'anchor'
    const linkCount = anchor ? 22 : 20
    const radiusX = anchor ? 1.09 : 1.18
    const radiusY = anchor ? 1.33 : 1.18
    const linkGeometry = anchor ? capsule(.33, .53, .048) : beveledLink(.30, .53, .095, .081)
    const studGeometry = new T.CylinderGeometry(.032, .032, .25, 12).rotateZ(Math.PI / 2)
    for (let i = 1; i < linkCount; i++) {
      const a = i / linkCount * TAU
      const x = Math.sin(a) * radiusX
      const y = Math.cos(a) * radiusY
      const z = .17 * Math.cos(a * 2) + .09 * Math.sin(a)
      const link = part(linkGeometry, x, y, z, !anchor && i % 2 ? satin : metal)
      link.rotation.z = Math.atan2(-radiusX * Math.cos(a), -radiusY * Math.sin(a))
      link.rotateY(i % 2 ? 1.19 : -.23)
      if (anchor) part(studGeometry, x, y, z).quaternion.copy(link.quaternion)
    }
    const clasp = part(capsule(.23, .49, .043), 0, radiusY, .17)
    clasp.rotation.z = Math.PI / 2
    const gate = part(new RoundedBoxGeometry(.18, .07, .08, 3, .024), 0, radiusY - .073, .18, satin)
    gate.rotation.z = .05
    return fit(group, [.39, -.22, anchor ? -.29 : .34], 2.67)
  }

  if (id === 'cuff') {
    const shape = new T.Shape()
    const begin = .44
    const end = TAU - begin
    shape.absellipse(0, 0, 1.17, .88, begin, end, false, 0)
    shape.lineTo(Math.cos(end) * .93, Math.sin(end) * .66)
    shape.absellipse(0, 0, .93, .66, end, begin, true, 0)
    shape.closePath()
    part(extrude(shape, .44, .047))
    const groove = new T.EllipseCurve(0, 0, 1.185, .895, begin + .09, end - .10)
    const points = groove.getPoints(65).map(p => new T.Vector3(p.x, p.y, .047))
    part(new T.TubeGeometry(new T.CatmullRomCurve3(points), 72, .014, 8), 0, 0, 0, dark)
    for (const sign of [-1, 1]) {
      part(new RoundedBoxGeometry(.26, .19, .58, 4, .05), .96, .32 * sign, 0, satin).rotation.z = -.45 * sign
    }
    const mark = part(new T.PlaneGeometry(.31, .128), .54, -.64, .29, hallmark())
    mark.rotation.z = .25
    return fit(group, [.67, -.32, -.55], 2.54)
  }

  if (id === 'lock') {
    const links = 11
    const hit = beveledLink(.41, .67, .11, .13)
    for (let i = 1; i < links; i++) {
      const a = i / links * TAU
      const link = part(hit, Math.cos(a) * 1.03, Math.sin(a) * .78, Math.cos(a) * .19, i % 2 ? metal : satin)
      link.rotation.z = Math.atan2(1.03 * Math.sin(a), .78 * Math.cos(a))
      link.rotateY(i % 2 ? .72 : -.45)
    }
    part(new RoundedBoxGeometry(.45, .56, .27, 4, .058), 1.01, 0, .17)
    part(new RoundedBoxGeometry(.38, .025, .017, 2, .007), 1.01, 0, .31, dark)
    return fit(group, [.51, -.4, -.35], 2.65)
  }

  if (id === 'obelisk') {
    const shape = outline([[-.40, -.51], [-.19, -.82], [.26, -.76], [.42, -.39], [.34, .55], [.14, .83], [-.31, .65]])
    part(extrude(shape, .30, .07), 0, -.39)
    const facet = outline([[-.12, -.54], [.22, -.44], [.27, .33], [.13, .57], [-.12, .34]])
    part(extrude(facet, .028, .009), 0, -.39, .219, satin)
    part(new RoundedBoxGeometry(.12, .46, .019, 3, .009), .078, -.45, .244, dark).rotation.z = -.06
    part(capsule(.26, .36, .045), -.035, .46).rotation.y = .40
    const cord = new T.CatmullRomCurve3([
      new T.Vector3(-.72, 1.36, -.22), new T.Vector3(-.54, 1.12, -.04),
      new T.Vector3(-.05, .58, .01), new T.Vector3(.48, 1.01, -.06), new T.Vector3(.72, 1.36, -.22),
    ])
    part(new T.TubeGeometry(cord, 48, .034, 12), 0, 0, 0, cordMaterial)
    for (const sign of [-1, 1]) {
      part(new RoundedBoxGeometry(.12, .24, .12, 3, .028), .67 * sign, 1.30, -.17, satin).rotation.z = -.64 * sign
    }
    return fit(group, [.12, -.55, -.17], 2.48)
  }

  return group
}

function hallmark() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 48
  const context = canvas.getContext('2d')!
  context.fillStyle = '#242327'
  context.font = 'bold 34px monospace'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText('925', 64, 24)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
}
