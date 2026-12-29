/**
 * Portfolio island.
 *
 * A large procedural world: an organic coast, painted roads and plazas baked
 * into one map, five landmark buildings, instanced trees / rocks / street
 * lamps, drifting clouds, an animated sea, a bobbing boat and a lighthouse
 * beam at night. Everything is built from Three.js primitives and canvas
 * textures — no model files are downloaded.
 */
import type * as Three from 'three'
import { damp, step } from '@/components/three/motion'
import { covers } from '@/app/covers'
import { carStart, island, worldStations, type WorldStationId } from '@/data/world'
import travelArt from '@/assets/interaction/panel-2.svg'
import factoryArt from '@/assets/interaction/welder-training.webp'
import guardArt from '@/assets/interaction/ill-pro.svg'
import headphonesUrl from '@/assets/models/headphones.glb?url'

export type ThreeNS = typeof import('three')
export type RoundedBoxCtor = typeof import('three/examples/jsm/geometries/RoundedBoxGeometry.js')['RoundedBoxGeometry']
export type RoomEnvCtor = typeof import('three/examples/jsm/environments/RoomEnvironment.js')['RoomEnvironment']

export interface WorldControl {
  night: () => boolean
  started: () => boolean
  inputEnabled: () => boolean
  paused: () => boolean
  keys: Set<string>
  stick: { x: number; y: number }
  boostTouch: () => boolean
  onReady: () => void
  onSpeed: (value: number) => void
  onNear: (id: WorldStationId | null) => void
}

export interface WorldHandle {
  dispose: () => void
  /** WorldStage registers its DOM labels here; the scene projects them each frame. */
  setLabel: (id: WorldStationId, el: HTMLElement | null) => void
}

export interface WorldMountArgs {
  THREE: ThreeNS
  RoundedBox: RoundedBoxCtor
  RoomEnvironment: RoomEnvCtor
  software: boolean
  host: HTMLElement
  canvas: HTMLCanvasElement
  control: WorldControl
}

export function mountWorld(args: WorldMountArgs): WorldHandle {
  const { THREE, RoundedBox, RoomEnvironment, software, host, canvas, control } = args

  const HW = island.halfW
  const HZ = island.halfZ
  const EDGE = island.edge
  const RIDE_X = HW - 9
  const RIDE_Z = HZ - 8
  const RIDE_R = 17
  const CAR_R = 0.98

  let disposed = false
  let firstFrame = true
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 420)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.04).texture
  scene.environment = env
  scene.environmentIntensity = 0.32
  pmrem.dispose()

  /* ============================================================
     Small builders and helpers
     ============================================================ */

  const mat = (options: Record<string, unknown>) =>
    new THREE.MeshStandardMaterial(options as ConstructorParameters<typeof THREE.MeshStandardMaterial>[0])
  const box = (w: number, h: number, d: number, seg = 4, radius = 0.08) => new RoundedBox(w, h, d, seg, radius)
  const shadowed = <T extends Three.Object3D>(object: T, cast = true, receive = true): T => {
    object.traverse((child) => {
      const mesh = child as Three.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = cast
        mesh.receiveShadow = receive
      }
    })
    return object
  }
  const makeCanvas = (w: number, h: number) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    return c
  }
  const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const c = makeCanvas(w, h)
    const g = c.getContext('2d')!
    draw(g, w, h)
    const texture = new THREE.CanvasTexture(c)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = software ? 1 : 8
    return { canvas: c, g, texture }
  }

  const FONT_DISPLAY = '"Bricolage Grotesque", Inter, "Noto Sans SC", sans-serif'
  const FONT_MONO = '"JetBrains Mono", Consolas, monospace'
  const FONT_UI = 'Inter, "Noto Sans SC", sans-serif'

  /** Materials whose emissive glow follows the day / night mix. */
  const glows: { mat: Three.MeshStandardMaterial; day: number; night: number }[] = []
  const glow = (material: Three.MeshStandardMaterial, day: number, night: number) => {
    material.emissiveIntensity = day
    glows.push({ mat: material, day, night })
    return material
  }

  function roundRectPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    g.beginPath()
    g.moveTo(x + r, y)
    g.lineTo(x + w - r, y)
    g.quadraticCurveTo(x + w, y, x + w, y + r)
    g.lineTo(x + w, y + h - r)
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    g.lineTo(x + r, y + h)
    g.quadraticCurveTo(x, y + h, x, y + h - r)
    g.lineTo(x, y + r)
    g.quadraticCurveTo(x, y, x + r, y)
    g.closePath()
  }

  function roundedRectShape(w: number, h: number, r: number) {
    const shape = new THREE.Shape()
    const x = -w / 2
    const y = -h / 2
    shape.moveTo(x + r, y)
    shape.lineTo(x + w - r, y)
    shape.quadraticCurveTo(x + w, y, x + w, y + r)
    shape.lineTo(x + w, y + h - r)
    shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    shape.lineTo(x + r, y + h)
    shape.quadraticCurveTo(x, y + h, x, y + h - r)
    shape.lineTo(x, y + r)
    shape.quadraticCurveTo(x, y, x + r, y)
    return shape
  }

  const insideRounded = (x: number, z: number, hw: number, hh: number, r: number) => {
    const qx = Math.max(0, Math.abs(x) - (hw - r))
    const qz = Math.max(0, Math.abs(z) - (hh - r))
    return qx * qx + qz * qz <= r * r
  }

  let seed = 20261215
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  /* ============================================================
     The road network (shared by the map painter and the lamps)
     ============================================================ */

  // A ring road around the island, with landmarks set back on their own plazas.
  // Short driveways (spurs) connect each plaza to the ring or the avenue, so the
  // main route stays clear for driving.
  const loopWaypoints: [number, number][] = [
    [-8, -29],
    [8, -31],
    [24, -32.5],
    [37.5, -28],
    [45, -14],
    [45, 4],
    [40, 20],
    [26, 28],
    [4, 31],
    [-16, 30],
    [-33, 26],
    [-44, 14],
    [-47, 0],
    [-45, -15],
    [-34, -25],
    [-17, -29],
  ]
  const avenueWaypoints: [number, number][] = [
    [0, 1.6],
    [0, 8],
    [1, 18],
    [2, 29],
  ]

  const sampleCurve = (pts: [number, number][], closed: boolean, divisions: number): [number, number][] => {
    const curve = new THREE.CatmullRomCurve3(
      pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      closed,
      'catmullrom',
      0.5,
    )
    return curve.getPoints(divisions).map((v) => [v.x, v.z])
  }
  const loopSamples = sampleCurve(loopWaypoints, true, 300)
  const avenueSamples = sampleCurve(avenueWaypoints, false, 110)
  const baseRoadSamples = [...loopSamples, ...avenueSamples]

  const spurSamples: [number, number][][] = []
  worldStations.forEach((station, index) => {
    let near = baseRoadSamples[0]!
    let best = Infinity
    for (const point of baseRoadSamples) {
      const d = (point[0] - station.x) ** 2 + (point[1] - station.z) ** 2
      if (d < best) {
        best = d
        near = point
      }
    }
    const distance = Math.sqrt(best)
    const edgeR = station.radius + 2.1 + 0.55
    if (distance <= station.radius + 3.1) return // the avenue already ends at the plaza edge
    const dirX = (near[0] - station.x) / distance
    const dirZ = (near[1] - station.z) / distance
    const edge: [number, number] = [station.x + dirX * edgeR, station.z + dirZ * edgeR]
    const midX = (edge[0] + near[0]) / 2
    const midZ = (edge[1] + near[1]) / 2
    const bend = Math.min(1.4, (distance - edgeR) * 0.14) * (index % 2 === 0 ? 1 : -1)
    const mid: [number, number] = [midX - dirZ * bend, midZ + dirX * bend]
    spurSamples.push(sampleCurve([edge, mid, [near[0], near[1]]], false, 16))
  })

  const roadSamples = [...baseRoadSamples, ...spurSamples.flat()]

  const distToRoad = (x: number, z: number): number => {
    let best = Infinity
    for (let i = 0; i < roadSamples.length; i += 2) {
      const p = roadSamples[i]!
      const dx = x - p[0]
      const dz = z - p[1]
      const d = dx * dx + dz * dz
      if (d < best) best = d
    }
    return Math.sqrt(best)
  }

  /* ============================================================
     The painted island map (grass, sand, roads, plazas, flowers)
     ============================================================ */

  const MAP_W = 2048
  const MAP_H = Math.round((MAP_W * HZ) / HW)
  const pxPerUnit = MAP_W / (HW * 2)
  const P = (x: number, z: number): [number, number] => [(x + HW) * pxPerUnit, (z + HZ) * pxPerUnit]

  const mapTexture = canvasTexture(MAP_W, MAP_H, (g, w, h) => {
    const s = pxPerUnit
    // grass
    g.fillStyle = '#7d9c60'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 520; i++) {
      const x = rnd() * w
      const y = rnd() * h
      const r = 16 + rnd() * 96
      g.fillStyle = rnd() > 0.5 ? 'rgba(88,120,74,0.15)' : 'rgba(168,190,120,0.14)'
      g.beginPath()
      g.ellipse(x, y, r, r * (0.45 + rnd() * 0.45), rnd() * Math.PI, 0, Math.PI * 2)
      g.fill()
    }

    // sand rim around the coast (half of the stroke is clipped by the island shape)
    roundRectPath(g, 4, 4, w - 8, h - 8, EDGE * s)
    g.lineWidth = 15 * s
    g.strokeStyle = '#e7d5af'
    g.stroke()
    roundRectPath(g, 10 * s, 10 * s, w - 20 * s, h - 20 * s, Math.max(4, EDGE - 10) * s)
    g.lineWidth = 0.7 * s
    g.strokeStyle = 'rgba(196,171,124,0.65)'
    g.stroke()

    const strokeWorld = (samples: [number, number][], closed: boolean, widthUnits: number, color: string, dash?: number[]) => {
      g.beginPath()
      samples.forEach(([x, z], i) => {
        const [px, py] = P(x, z)
        if (i === 0) g.moveTo(px, py)
        else g.lineTo(px, py)
      })
      if (closed) g.closePath()
      g.lineCap = 'round'
      g.lineJoin = 'round'
      g.lineWidth = widthUnits * s
      g.strokeStyle = color
      if (dash) g.setLineDash(dash.map((d) => d * s))
      g.stroke()
      if (dash) g.setLineDash([])
    }

    // roads: short driveways first, then the ring and the avenue on top
    const roads: [([number, number][]), boolean, number][] = [
      ...spurSamples.map((samples) => [samples, false, 3.7] as [([number, number][]), boolean, number]),
      [loopSamples, true, 5.4],
      [avenueSamples, false, 4.4],
    ]
    for (const [samples, closed, width] of roads) {
      strokeWorld(samples, closed, width + 1.4, '#c5b591')
      strokeWorld(samples, closed, width + .32, '#fff4d3')
      strokeWorld(samples, closed, width, '#808685')
    }
    for (const [samples, closed, width] of roads) {
      if (width > 4) strokeWorld(samples, closed, 0.22, 'rgba(255,251,240,0.7)', [0.9, 2.4])
    }

    // plazas under every landmark
    for (const station of worldStations) {
      const [cx, cy] = P(station.x, station.z)
      const r = (station.radius + 2.1) * s
      g.beginPath()
      g.arc(cx, cy, r, 0, Math.PI * 2)
      g.fillStyle = '#f0e7d4'
      g.fill()
      g.lineWidth = 0.5 * s
      g.strokeStyle = '#c4b693'
      g.stroke()
      g.save()
      g.beginPath()
      g.arc(cx, cy, r, 0, Math.PI * 2)
      g.clip()
      g.strokeStyle = 'rgba(120,104,78,0.13)'
      g.lineWidth = 1.4
      for (let k = 1; k <= 4; k++) {
        g.beginPath()
        g.arc(cx, cy, (r * k) / 5, 0, Math.PI * 2)
        g.stroke()
      }
      for (let a = 0; a < 12; a++) {
        g.beginPath()
        g.moveTo(cx, cy)
        const ang = (a / 12) * Math.PI * 2
        g.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r)
        g.stroke()
      }
      g.restore()
    }

    // flower clusters on open grass
    const flowerColors = ['#ffe08a', '#ff9a78', '#fff4e2', '#e7b1cf', '#ffd0b5']
    let placed = 0
    let attempts = 0
    while (placed < 150 && attempts++ < 1600) {
      const x = (rnd() * 2 - 1) * (HW - 8)
      const z = (rnd() * 2 - 1) * (HZ - 8)
      if (!insideRounded(x, z, HW - 8, HZ - 8, EDGE - 8)) continue
      if (distToRoad(x, z) < 4.4) continue
      if (worldStations.some((st) => Math.hypot(x - st.x, z - st.z) < st.radius + 3.2)) continue
      placed++
      const [cx, cy] = P(x, z)
      const color = flowerColors[Math.floor(rnd() * flowerColors.length)]!
      for (let k = 0; k < 3; k++) {
        g.fillStyle = color
        g.globalAlpha = 0.75
        g.beginPath()
        g.arc(cx + (rnd() - 0.5) * 26, cy + (rnd() - 0.5) * 26, 2 + rnd() * 2.4, 0, Math.PI * 2)
        g.fill()
      }
      g.globalAlpha = 1
    }
  })

  mapTexture.texture.wrapS = mapTexture.texture.wrapT = THREE.ClampToEdgeWrapping
  mapTexture.texture.repeat.set(1 / (HW * 2), 1 / (HZ * 2))
  mapTexture.texture.offset.set(0.5, 0.5)

  /* ============================================================
     Lighting
     ============================================================ */

  const hemi = new THREE.HemisphereLight(0xffffff, 0xb3a98c, 0.88)
  scene.add(hemi)

  const sun = new THREE.DirectionalLight(0xfff0d6, 2.55)
  sun.position.set(-46, 66, 40)
  sun.castShadow = true
  const shadowSize = software ? 1024 : 2048
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  sun.shadow.camera.left = -72
  sun.shadow.camera.right = 72
  sun.shadow.camera.top = 56
  sun.shadow.camera.bottom = -56
  sun.shadow.camera.near = 2
  sun.shadow.camera.far = 190
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.08
  sun.shadow.radius = 3.5
  scene.add(sun, sun.target)

  const dayLight = {
    hemiSky: new THREE.Color(0xffffff),
    hemiGround: new THREE.Color(0xb3a98c),
    sun: new THREE.Color(0xfff0d6),
    sunPos: new THREE.Vector3(-49, 40, 23),
  }
  const nightLight = {
    hemiSky: new THREE.Color(0x8fa4ff),
    hemiGround: new THREE.Color(0x161822),
    sun: new THREE.Color(0xa9bcff),
    sunPos: new THREE.Vector3(40, 58, -34),
  }

  /* ============================================================
     The island: top, cliff, sea, hills, clouds
     ============================================================ */

  const topMat = mat({
    map: mapTexture.texture,
    bumpMap: mapTexture.texture,
    bumpScale: 0.1,
    roughness: 0.95,
    metalness: 0,
  })
  const topGeo = new THREE.ShapeGeometry(roundedRectShape(HW * 2, HZ * 2, EDGE), 36)
  const top = new THREE.Mesh(topGeo, topMat)
  top.rotation.x = -Math.PI / 2
  top.position.y = 0.02
  top.receiveShadow = true
  scene.add(top)

  const cliffGeo = new THREE.ExtrudeGeometry(roundedRectShape(HW * 2 - 1.6, HZ * 2 - 1.6, EDGE - 1.2), {
    depth: 5.4,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: 0.6,
    bevelThickness: 0.6,
    curveSegments: 28,
    steps: 1,
  })
  const cliffMat = mat({ color: 0x6f5741, roughness: 0.92, metalness: 0.02 })
  const cliff = new THREE.Mesh(cliffGeo, cliffMat)
  cliff.rotation.x = -Math.PI / 2
  cliff.position.y = -6.25
  cliff.castShadow = true
  cliff.receiveShadow = true
  scene.add(cliff)

  // Sea: a huge plane with a tiled wave texture whose offset drifts each frame.
  const seaCanvas = makeCanvas(512, 512)
  {
    const g = seaCanvas.getContext('2d')!
    g.fillStyle = '#5b93b2'
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 70; i++) {
      const y = (i / 70) * 512 + (rnd() - 0.5) * 6
      const amp = 5 + rnd() * 9
      const light = rnd() > 0.5
      g.strokeStyle = light ? 'rgba(196,230,240,0.22)' : 'rgba(43,82,110,0.22)'
      g.lineWidth = 1.5 + rnd() * 3.5
      g.beginPath()
      for (let x = -8; x <= 520; x += 16) {
        const yy = y + Math.sin((x / 512) * Math.PI * 4 + i * 0.7) * amp
        if (x === -8) g.moveTo(x, yy)
        else g.lineTo(x, yy)
      }
      g.stroke()
    }
  }
  const seaTex = new THREE.CanvasTexture(seaCanvas)
  seaTex.colorSpace = THREE.SRGBColorSpace
  seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping
  seaTex.repeat.set(10, 10)
  seaTex.anisotropy = software ? 1 : 4
  const seaMat = mat({ map: seaTex, color: 0xffffff, roughness: 0.36, metalness: 0.18, envMapIntensity: 0.55 })
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100), seaMat)
  sea.rotation.x = -Math.PI / 2
  sea.position.y = -7.4
  scene.add(sea)

  // Soft shadow of the floating island on the water.
  const blobTex = canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2)
    grad.addColorStop(0, 'rgba(8,22,34,0.55)')
    grad.addColorStop(0.6, 'rgba(8,22,34,0.22)')
    grad.addColorStop(1, 'rgba(8,22,34,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  }).texture
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.6 })
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(190, 140), blobMat)
  blob.rotation.x = -Math.PI / 2
  blob.position.y = -7.2
  scene.add(blob)

  // Corner hills, outside the drivable bounds, to give the horizon some shape.
  const hillMat = mat({ color: 0x75945b, roughness: 1, metalness: 0 })
  const hillGeo = new THREE.SphereGeometry(1, 28, 18)
  const hills: [number, number, number, number, number][] = [
    [-48, -28, 10, 4.6, 7.5],
    [47, -29, 9.5, 3.8, 7],
    [-47, 28, 9, 3.4, 6.5],
    [47, 28, 9.5, 3.8, 7],
    [-25, 34, 8.5, 2.8, 5],
  ]
  for (const [x, z, rx, ry, rz] of hills) {
    const hill = new THREE.Mesh(hillGeo, hillMat)
    hill.position.set(x, -0.9, z)
    hill.scale.set(rx, ry, rz)
    hill.receiveShadow = true
    hill.castShadow = false
    scene.add(hill)
  }

  // Clouds: small groups of squashed spheres drifting slowly.
  const cloudMat = mat({ color: 0xffffff, roughness: 1, metalness: 0, transparent: true, opacity: 0.9 })
  const cloudGeo = new THREE.SphereGeometry(1, 14, 10)
  const cloudSpecs: [number, number, number, number, number][] = [
    [-42, 30, -30, 1.25, 0.42],
    [16, 35, -38, 1.55, 0.55],
    [48, 29, -8, 1.0, 0.34],
    [-26, 32, 24, 1.3, 0.48],
    [22, 27, 32, 0.92, 0.3],
    [-66, 38, 2, 1.7, 0.6],
    [64, 33, 28, 1.2, 0.45],
  ]
  const clouds: { group: Three.Group; speed: number; wrap: number }[] = []
  for (const [x, y, z, scale, speed] of cloudSpecs) {
    const group = new THREE.Group()
    group.position.set(x, y + 10, z)
    const puffs: [number, number, number, number][] = [
      [-1.6, 0.1, 0.2, 1.5],
      [0.2, 0.45, 0, 2.0],
      [1.9, 0.05, -0.1, 1.35],
      [0.5, -0.15, 1.2, 1.1],
    ]
    for (const [px, py, pz, ps] of puffs) {
      const puff = new THREE.Mesh(cloudGeo, cloudMat)
      puff.position.set(px, py, pz)
      puff.scale.set(ps, ps * 0.55, ps)
      group.add(puff)
    }
    group.scale.setScalar(scale * 2.2)
    scene.add(group)
    clouds.push({ group, speed, wrap: 92 })
  }

  /* ============================================================
     Shared materials
     ============================================================ */

  const woodMat = mat({ color: 0x9c6f45, roughness: 0.72, metalness: 0.04 })
  const woodDark = mat({ color: 0x6d4a2d, roughness: 0.8, metalness: 0.03 })
  const creamMat = mat({ color: 0xf3ecdd, roughness: 0.82, metalness: 0.01 })
  const paperMat = mat({ color: 0xf6f0e3, roughness: 0.86, metalness: 0.01 })
  const slateMat = mat({ color: 0x2b3038, roughness: 0.58, metalness: 0.25 })
  const darkMetal = mat({ color: 0x2a2c31, roughness: 0.45, metalness: 0.55 })
  const stoneMat = mat({ color: 0xb9b1a0, roughness: 0.94, metalness: 0.02 })
  const orangeMat = mat({ color: 0xf25a2c, roughness: 0.45, metalness: 0.18 })
  const orangeDeep = mat({ color: 0xd94822, roughness: 0.5, metalness: 0.15 })
  const terracotta = mat({ color: 0xcf5a38, roughness: 0.78, metalness: 0.02 })
  const tealBody = mat({ color: 0x2f545c, roughness: 0.74, metalness: 0.04 })
  const warmWindow = mat({ color: 0x4a3524, emissive: 0xffc37a, emissiveIntensity: 0.2, roughness: 0.5 })
  glow(warmWindow, 0.2, 1.35)
  const warmWindow2 = mat({ color: 0x4a3524, emissive: 0xffb865, emissiveIntensity: 0.2, roughness: 0.5 })
  glow(warmWindow2, 0.2, 1.35)

  const addToScene = (group: Three.Group, x: number, z: number, rotY = 0) => {
    group.position.set(x, 0, z)
    group.rotation.y = rotY
    scene.add(group)
    return group
  }

  /* ============================================================
     Work campus
     ============================================================ */

  function buildWorkCampus() {
    const group = new THREE.Group()

    const plinth = new THREE.Mesh(box(15.2, 0.52, 9.4, 3, 0.2), stoneMat)
    plinth.position.set(0, 0.26, 0.4)
    group.add(plinth)

    const hall = new THREE.Mesh(box(11.8, 4.3, 6.6, 4, 0.32), creamMat)
    hall.position.set(0, 2.66, -0.7)
    group.add(hall)

    // side wing
    const wing = new THREE.Mesh(box(3.8, 3.1, 5.2, 3, 0.3), creamMat)
    wing.position.set(6.9, 2.06, -1.6)
    group.add(wing)
    const wingRoof = new THREE.Mesh(box(4.3, 0.3, 5.7, 3, 0.12), orangeDeep)
    wingRoof.position.set(6.9, 3.75, -1.6)
    group.add(wingRoof)
    const wingGlassMat = mat({ color: 0x1f2f3a, roughness: 0.25, metalness: 0.5, emissive: 0xffc37a, emissiveIntensity: 0.05 })
    glow(wingGlassMat, 0.05, 0.55)
    for (const wx of [6.0, 7.8]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.3), wingGlassMat)
      win.position.set(wx, 2.25, 1.01 + 0.002)
      group.add(win)
    }

    // glass facade with three lit project windows and a lit double door
    const facade = canvasTexture(1024, 384, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, '#1b2a36')
      grad.addColorStop(1, '#263d4c')
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
      // reflection bands
      g.save()
      g.globalAlpha = 0.08
      g.fillStyle = '#ffffff'
      g.beginPath()
      g.moveTo(120, 0)
      g.lineTo(300, 0)
      g.lineTo(120, h)
      g.lineTo(-60, h)
      g.fill()
      g.restore()

      const margin = 72
      const gap = 24
      const winW = (w - margin * 2 - gap * 2) / 3
      const top = 42
      const winH = 164
      for (let i = 0; i < 3; i++) {
        const x = margin + i * (winW + gap)
        const warm = i % 2 === 0 ? '#ffd79c' : '#ffc983'
        const wg = g.createLinearGradient(0, top, 0, top + winH)
        wg.addColorStop(0, warm)
        wg.addColorStop(1, i % 3 === 0 ? '#ff9d58' : '#ffb168')
        g.fillStyle = wg
        roundRect(g, x, top, winW, winH, 10)
        g.fill()
        g.strokeStyle = 'rgba(26,34,42,0.85)'
        g.lineWidth = 4
        g.beginPath()
        g.moveTo(x + winW / 2, top)
        g.lineTo(x + winW / 2, top + winH)
        g.moveTo(x, top + winH * 0.46)
        g.lineTo(x + winW, top + winH * 0.46)
        g.stroke()
        // index under each window, clear of the doorway
        g.fillStyle = 'rgba(244,236,220,0.9)'
        g.font = `600 27px ${FONT_MONO}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(String(i + 1).padStart(2, '0'), x + winW / 2, 234)
      }
      g.textAlign = 'left'

      // lit double doorway in the middle, below the numbers
      g.fillStyle = '#14202a'
      roundRect(g, w / 2 - 100, 262, 200, 122, 8)
      g.fill()
      for (const dx of [-92, 8]) {
        const dg = g.createLinearGradient(0, 268, 0, 380)
        dg.addColorStop(0, '#ffd79c')
        dg.addColorStop(1, '#c9793f')
        g.fillStyle = dg
        roundRect(g, w / 2 + dx, 268, 84, 116, 4)
        g.fill()
      }
      g.strokeStyle = 'rgba(20,32,42,0.9)'
      g.lineWidth = 6
      g.beginPath()
      g.moveTo(w / 2, 266)
      g.lineTo(w / 2, 382)
      g.stroke()
      g.fillStyle = '#16222c'
      g.fillRect(w / 2 - 9, 318, 7, 22)
      g.fillRect(w / 2 + 2, 318, 7, 22)
    })
    const facadeMat = mat({
      map: facade.texture,
      emissiveMap: facade.texture,
      emissive: 0xffffff,
      emissiveIntensity: 0.28,
      roughness: 0.42,
      metalness: 0.2,
    })
    glow(facadeMat, 0.28, 1.05)
    const facadePlane = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 3.4), facadeMat)
    facadePlane.position.set(0, 2.68, 2.605)
    facadePlane.castShadow = false
    group.add(facadePlane)
    // Keep a complete canvas on the GPU even when an SVG cannot decode.
    const titles = ['OnePhoto', 'SafeOnboard', 'FraudGuard']
    for (const [i, src] of [travelArt, factoryArt, guardArt].entries()) {
      const fallback = (g: CanvasRenderingContext2D, w:number, h:number) => {
        g.fillStyle = ['#e9cf9c','#a5dbf6','#c7c4fa'][i]!
        g.fillRect(0,0,w,h)
        g.fillStyle = '#152d38'
        g.font = 'bold 70px ' + FONT_UI
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(titles[i]!,w/2,h/2,w-40)
      }
      const {g,canvas,texture} = canvasTexture(560,276,fallback)
      const image = new Image()
      image.onload = () => {
        if (disposed || !image.naturalWidth || !image.naturalHeight) return
        const scale = Math.max(canvas.width/image.naturalWidth,canvas.height/image.naturalHeight)
        const w = image.naturalWidth * scale, h = image.naturalHeight * scale
        try {
          g.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h)
        } catch { fallback(g,canvas.width,canvas.height) }
        texture.needsUpdate = true
        needsRender = true
      }
      image.src = src
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.79, 1.37),
        new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }))
      panel.position.set((i - 1) * 3.12, 3.28, 2.63)
      group.add(panel)
    }

    // roof slab, fascia, sign
    const roof = new THREE.Mesh(box(12.9, 0.42, 7.7, 3, 0.2), slateMat)
    roof.position.set(0, 4.98, -0.7)
    group.add(roof)
    const fascia = new THREE.Mesh(box(13.0, 0.22, 0.24, 2, 0.08), orangeMat)
    fascia.position.set(0, 4.88, 3.12)
    group.add(fascia)

    const signTex = canvasTexture(1024, 192, (g, w, h) => {
      g.fillStyle = '#1b1e23'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#f4eee1'
      g.font = `800 96px ${FONT_DISPLAY}`
      g.textBaseline = 'middle'
      g.fillText('作品馆', 44, h / 2 + 4)
      g.fillStyle = '#ff7a4e'
      g.font = `600 32px ${FONT_MONO}`
      g.textAlign = 'right'
      g.fillText('WORK   03', w - 44, h / 2 + 6)
      g.textAlign = 'left'
    })
    const signBox = new THREE.Mesh(box(5.6, 1.06, 0.2, 2, 0.06), slateMat)
    signBox.position.set(0, 5.82, 2.3)
    group.add(signBox)
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(5.36, 1.0), new THREE.MeshBasicMaterial({ map: signTex.texture, toneMapped:false }))
    signFace.position.set(0, 5.82, 2.405)
    signFace.castShadow = false
    group.add(signFace)

    // entrance canopy + steps
    const canopy = new THREE.Mesh(box(3.45, 0.11, 1.22, 2, 0.045), slateMat)
    canopy.position.set(0, 2.36, 3.21)
    group.add(canopy)
    for (const sx of [-1.55, 1.55]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 12), darkMetal)
      post.position.set(sx, 1.22, 3.72)
      group.add(post)
    }
    const stepA = new THREE.Mesh(box(5.4, 0.2, 1.3, 2, 0.06), stoneMat)
    stepA.position.set(0, 0.62, 4.2)
    group.add(stepA)
    const stepB = new THREE.Mesh(box(6.2, 0.2, 1.2, 2, 0.06), stoneMat)
    stepB.position.set(0, 0.46, 5.15)
    group.add(stepB)

    // flagpole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.4, 10), darkMetal)
    pole.position.set(-5.4, 7.2, -2.6)
    group.add(pole)
    const flagShape = new THREE.Shape()
    flagShape.moveTo(0, 0)
    flagShape.lineTo(1.8, -0.5)
    flagShape.lineTo(0, -1.0)
    flagShape.closePath()
    const flag = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), mat({ color: 0xff5a36, roughness: 0.8, side: THREE.DoubleSide }))
    flag.position.set(-5.35, 9.35, -2.6)
    group.add(flag)

    // a couple of planters out front
    for (const sx of [-3.9, 3.9]) {
      const planter = new THREE.Mesh(box(0.9, 0.6, 0.9, 2, 0.08), woodDark)
      planter.position.set(sx, 0.82, 3.9)
      group.add(planter)
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), hillMat)
      bush.position.set(sx, 1.42, 3.9)
      group.add(bush)
    }

    return shadowed(group)
  }

  function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    g.beginPath()
    g.moveTo(x + r, y)
    g.quadraticCurveTo(x, y, x, y + r)
    g.lineTo(x, y + h - r)
    g.quadraticCurveTo(x, y + h, x + r, y + h)
    g.lineTo(x + w - r, y + h)
    g.quadraticCurveTo(x + w, y + h, x + w, y + h - r)
    g.lineTo(x + w, y + r)
    g.quadraticCurveTo(x + w, y, x + w - r, y)
    g.closePath()
  }

  const workStation = worldStations.find((st) => st.id === 'work')!
  addToScene(buildWorkCampus(), workStation.x, workStation.z, 0)

  /* ============================================================
     About — the studio with the giant work badge
     ============================================================ */

  function buildAboutStudio() {
    const group = new THREE.Group()

    const house = new THREE.Mesh(box(7.4, 4.1, 5.4, 4, 0.3), creamMat)
    house.position.set(0, 2.05, 0)
    group.add(house)

    // pitched roof
    const roofShape = new THREE.Shape()
    roofShape.moveTo(-4.5, 0)
    roofShape.lineTo(4.5, 0)
    roofShape.lineTo(0, 2.15)
    roofShape.closePath()
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 6.0, bevelEnabled: false })
    const roofMesh = new THREE.Mesh(roofGeo, terracotta)
    roofMesh.position.set(0, 4.1, -3.0)
    group.add(roofMesh)

    const chimney = new THREE.Mesh(box(0.62, 1.5, 0.62, 2, 0.08), stoneMat)
    chimney.position.set(2.4, 5.3, -1.2)
    group.add(chimney)

    // door and round window
    const door = new THREE.Mesh(box(1.32, 2.25, 0.14, 3, 0.06), woodDark)
    door.position.set(-1.35, 1.12, 2.72)
    group.add(door)
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), mat({ color: 0xd9b06a, roughness: 0.35, metalness: 0.7 }))
    knob.position.set(-0.8, 1.1, 2.82)
    group.add(knob)
    const roundWin = new THREE.Mesh(new THREE.CircleGeometry(0.55, 28), warmWindow)
    roundWin.position.set(1.55, 2.75, 2.715)
    group.add(roundWin)
    const winFrame = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.07, 8, 28), woodDark)
    winFrame.position.set(1.55, 2.75, 2.72)
    group.add(winFrame)

    // sign
    const signTex = canvasTexture(512, 128, (g, w, h) => {
      g.fillStyle = '#1b1d22'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#f4eee1'
      g.font = `700 48px ${FONT_DISPLAY}`
      g.textBaseline = 'middle'
      g.fillText('工作室', 30, h / 2 + 2)
      g.fillStyle = '#ff7a4e'
      g.font = `600 26px ${FONT_MONO}`
      g.textAlign = 'right'
      g.fillText('ABOUT', w - 30, h / 2 + 2)
      g.textAlign = 'left'
    })
    const signBoard = new THREE.Mesh(box(2.5, 0.66, 0.12, 2, 0.05), slateMat)
    signBoard.position.set(-1.25, 3.45, 2.72)
    group.add(signBoard)
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 0.58), mat({ map: signTex.texture, roughness: 0.75 }))
    signFace.position.set(-1.25, 3.45, 2.79)
    signFace.castShadow = false
    group.add(signFace)

    // giant badge hanging from a wooden arm on the right
    const W = 640
    const H = 900
    const badgeDraw = (g: CanvasRenderingContext2D, photo?: HTMLImageElement) => {
      g.fillStyle = '#f4efe4'
      g.fillRect(0, 0, W, H)
      // lanyard slot at the top of the card
      g.fillStyle = '#c9c2b4'
      roundRect(g, W / 2 - 48, 18, 96, 20, 10)
      g.fill()
      g.fillStyle = '#17181b'
      g.textBaseline = 'middle'
      g.font = '600 26px "JetBrains Mono", Consolas, monospace'
      g.textAlign = 'left'
      g.fillText('PORTFOLIO', 44, 76)
      g.textAlign = 'right'
      g.fillText('AI PM', W - 44, 76)
      g.textAlign = 'left'

      // portrait well — the whole cut-out fits inside, never cropped
      g.fillStyle = '#e8e1d3'
      roundRect(g, 44, 102, W - 88, 514, 18)
      g.fill()
      if (photo) {
        const scale = Math.min((W - 88 - 20) / photo.width, (514 - 12) / photo.height)
        const dw = photo.width * scale
        const dh = photo.height * scale
        g.save()
        roundRect(g, 44, 102, W - 88, 514, 18)
        g.clip()
        g.drawImage(photo, 44 + (W - 88 - dw) / 2, 102 + (514 - dh) - 6, dw, dh)
        g.restore()
      }

      g.fillStyle = '#141518'
      g.font = '800 80px "Bricolage Grotesque", Inter, sans-serif'
      g.fillText('Jiaxiang Pei', 44, 668)
      g.fillStyle = '#5c5a54'
      g.font = '600 26px "JetBrains Mono", Consolas, monospace'
      g.fillText('CLASS OF 2028', 44, 724)
      g.fillStyle = '#2b2c30'
      g.font = '500 27px Inter, "Noto Sans SC", sans-serif'
      g.fillText('Henan University of Technology', 44, 764)
      g.fillStyle = '#ff5a36'
      g.fillRect(0, H - 92, W, 92)
      g.fillStyle = '#fff8f0'
      g.font = '700 28px "JetBrains Mono", Consolas, monospace'
      g.fillText('OPEN TO PRODUCT ROLES', 44, H - 46)
    }
    const badge = canvasTexture(W, H, (g) => badgeDraw(g))
    const photo = new Image()
    photo.onload = () => {
      badgeDraw(badge.g, photo)
      badge.texture.needsUpdate = true
    }
    photo.src = '/images/photo/portrait-cutout.webp'

    const card = new THREE.Mesh(box(2.75, 3.86, 0.16, 4, 0.1), paperMat)
    card.position.set(2.0, 5.05, 3.1)
    card.rotation.z = 0.02
    group.add(card)
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(2.52, 3.6),
      mat({ map: badge.texture, roughness: 0.8, metalness: 0 }),
    )
    face.position.set(2.0, 5.05, 3.2)
    face.rotation.z = 0.02
    face.castShadow = false
    group.add(face)

    const strapMat = mat({ color: 0xff5a36, roughness: 0.86, metalness: 0.02 })
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.12, 8.24, 3.02),
        new THREE.Vector3(side * 0.3, 7.86, 3.14),
        new THREE.Vector3(side * 0.2, 7.36, 3.18),
        new THREE.Vector3(side * 0.07, 7.04, 3.16),
      ])
      const strap = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.055, 8, false), strapMat)
      group.add(strap)
    }

    const clip = new THREE.Mesh(box(0.52, 0.46, 0.2, 3, 0.07), mat({ color: 0xd8d5ce, roughness: 0.3, metalness: 0.8 }))
    clip.position.set(2.0, 6.98, 3.16)
    group.add(clip)
    const clipSlot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.02), darkMetal)
    clipSlot.position.set(2.0, 6.98, 3.27)
    group.add(clipSlot)

    const arm = new THREE.Mesh(box(0.2, 0.2, 1.25, 2, 0.06), woodDark)
    arm.position.set(2.0, 8.22, 2.85)
    group.add(arm)
    const armPost = new THREE.Mesh(box(0.24, 0.6, 0.24, 2, 0.06), woodDark)
    armPost.position.set(2.0, 8.0, 2.35)
    group.add(armPost)

    // a little crate of textbooks by the door
    const crate = new THREE.Mesh(box(0.95, 0.8, 0.8, 2, 0.06), woodMat)
    crate.position.set(-3.0, 0.4, 3.2)
    crate.rotation.y = 0.3
    group.add(crate)

    return shadowed(group)
  }

  const aboutStation = worldStations.find((st) => st.id === 'about')!
  addToScene(buildAboutStudio(), aboutStation.x, aboutStation.z, 1.05)

  /* ============================================================
     Record shop
     ============================================================ */

  const spinners: { obj: Three.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[] = []

  /** The record-shop window: a warm interior with six sleeves on two shelves. */
  function drawShopWindow(g: CanvasRenderingContext2D, w: number, h: number, images: (HTMLImageElement | null)[]) {
    const grad = g.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, '#3d2c20')
    grad.addColorStop(1, '#6b4828')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    const fallback = ['#ff7a45', '#f2d9a0', '#3f7f96', '#d95b7a', '#7fa35f', '#f0b23e', '#5d5f9c', '#e8e2d4']
    const margin = 42
    const size = (h - 76) / 2
    const gap = (w - margin * 2 - size * 3) / 2
    for (let row = 0; row < 2; row++) {
      const y = 34 + row * (size + 26)
      // shelf
      g.fillStyle = 'rgba(26,17,10,0.7)'
      g.fillRect(margin - 12, y + size + 4, w - margin * 2 + 24, 8)
      for (let col = 0; col < 3; col++) {
        const index = row * 3 + col
        const x = margin + col * (size + gap)
        const image = images[index]
        g.save()
        roundRect(g, x, y, size, size, 6)
        g.clip()
        if (image) {
          // cover-fit inside the square, like the real sleeves
          const s = Math.max(size / image.width, size / image.height)
          const dw = image.width * s
          const dh = image.height * s
          g.drawImage(image, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh)
        } else {
          g.fillStyle = fallback[index % fallback.length]!
          g.fillRect(x, y, size, size)
          g.fillStyle = 'rgba(20,20,22,0.35)'
          g.beginPath()
          g.arc(x + size / 2, y + size / 2, size * 0.16, 0, Math.PI * 2)
          g.fill()
        }
        g.restore()
        g.strokeStyle = 'rgba(255,255,255,0.22)'
        g.lineWidth = 2
        roundRect(g, x, y, size, size, 6)
        g.stroke()
      }
    }
    g.save()
    g.globalAlpha = 0.1
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.moveTo(70, 0)
    g.lineTo(220, 0)
    g.lineTo(60, h)
    g.lineTo(-90, h)
    g.fill()
    g.restore()
    g.strokeStyle = 'rgba(247,241,227,0.7)'
    g.lineWidth = 10
    g.strokeRect(5, 5, w - 10, h - 10)
  }

  function buildRecordShop() {
    const group = new THREE.Group()

    const body = new THREE.Mesh(box(8.8, 4.0, 6.4, 4, 0.35), tealBody)
    body.position.set(0, 2.0, 0)
    group.add(body)

    const roof = new THREE.Mesh(box(9.6, 0.42, 7.1, 3, 0.2), creamMat)
    roof.position.set(0, 4.21, 0)
    group.add(roof)

    // striped awning
    const awningTex = canvasTexture(512, 128, (g, w, h) => {
      for (let i = 0; i < 16; i++) {
        g.fillStyle = i % 2 === 0 ? '#ff5a36' : '#f7f1e3'
        g.fillRect((i / 16) * w, 0, w / 16 + 1, h)
      }
    })
    const awning = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 1.9),
      mat({ map: awningTex.texture, roughness: 0.85, side: THREE.DoubleSide }),
    )
    awning.position.set(0, 3.42, 3.58)
    awning.rotation.x = -0.55
    awning.castShadow = false
    group.add(awning)

    // shop window with the six sleeves from the collection
    const windowTex = canvasTexture(768, 384, (g, w, h) => {
      drawShopWindow(g, w, h, [])
    })
    const shopCovers: (HTMLImageElement | null)[] = covers.map(() => null)
    covers.forEach((url, index) => {
      const image = new Image()
      image.onload = () => {
        shopCovers[index] = image
        drawShopWindow(windowTex.g, 768, 384, shopCovers)
        windowTex.texture.needsUpdate = true
        needsRender = true
      }
      image.src = url
    })
    const windowMat = mat({
      map: windowTex.texture,
      emissiveMap: windowTex.texture,
      emissive: 0xffffff,
      emissiveIntensity: 0.25,
      roughness: 0.4,
      metalness: 0.15,
    })
    glow(windowMat, 0.25, 1.05)
    const shopWindow = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 2.4), windowMat)
    shopWindow.position.set(-1.1, 1.82, 3.215)
    shopWindow.castShadow = false
    group.add(shopWindow)

    // door
    const door = new THREE.Mesh(box(1.45, 2.4, 0.14, 3, 0.06), woodDark)
    door.position.set(2.9, 1.2, 3.22)
    group.add(door)
    const porthole = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), warmWindow2)
    porthole.position.set(2.9, 1.72, 3.3)
    group.add(porthole)

    // roof sign
    const signTex = canvasTexture(1024, 176, (g, w, h) => {
      g.fillStyle = '#1c1f24'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#ff7a4e'
      g.beginPath()
      g.arc(64, h / 2, 18, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#f4eee1'
      g.font = `800 92px ${FONT_DISPLAY}`
      g.textBaseline = 'middle'
      g.fillText('唱片店', 104, h / 2 + 4)
      g.fillStyle = '#ff9a75'
      g.font = `600 26px ${FONT_MONO}`
      g.textAlign = 'right'
      g.fillText('RECORDS', w - 36, h / 2 + 6)
      g.textAlign = 'left'
    })
    const signBox = new THREE.Mesh(box(5.3, 1.0, 0.2, 2, 0.06), slateMat)
    signBox.position.set(-1.5, 5.15, 2.65)
    group.add(signBox)
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(5.06, 0.92), mat({ map: signTex.texture, roughness: 0.7 }))
    signFace.position.set(-1.5, 5.15, 2.76)
    signFace.castShadow = false
    group.add(signFace)

    // giant vinyl on the roof, spinning slowly
    const vinylPivot = new THREE.Group()
    vinylPivot.position.set(1.8, 6.55, 0.6)
    vinylPivot.rotation.x = Math.PI / 2 - 0.22
    const vinylSpin = new THREE.Group()
    vinylPivot.add(vinylSpin)
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(2.05, 2.05, 0.2, 48),
      mat({ color: 0x16171a, roughness: 0.38, metalness: 0.3 }),
    )
    disc.castShadow = true
    vinylSpin.add(disc)
    const grooves = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.035, 8, 48),
      mat({ color: 0x2e3036, roughness: 0.45, metalness: 0.35 }),
    )
    grooves.rotation.x = Math.PI / 2
    grooves.position.y = 0.105
    vinylSpin.add(grooves)
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.22, 36), orangeMat)
    label.position.y = 0.0
    vinylSpin.add(label)
    const labelRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.035, 8, 32), creamMat)
    labelRing.rotation.x = Math.PI / 2
    labelRing.position.y = 0.115
    vinylSpin.add(labelRing)
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 12), darkMetal)
    spindle.position.y = 0.08
    vinylSpin.add(spindle)
    group.add(vinylPivot)
    spinners.push({ obj: vinylSpin, axis: 'y', speed: 0.55 })

    // crates by the door
    const crateA = new THREE.Mesh(box(1.0, 0.85, 0.9, 2, 0.06), woodMat)
    crateA.position.set(-4.3, 0.43, 4.0)
    crateA.rotation.y = 0.25
    group.add(crateA)
    const sleeve = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.82), mat({ color: 0xf0b23e, roughness: 0.7, side: THREE.DoubleSide }))
    sleeve.position.set(-4.28, 1.1, 4.0)
    sleeve.rotation.y = 0.35
    sleeve.rotation.x = -0.12
    group.add(sleeve)

    return shadowed(group)
  }

  const musicStation = worldStations.find((st) => st.id === 'music')!
  addToScene(buildRecordShop(), musicStation.x, musicStation.z, -0.9)

  /* ============================================================
     Contact — the post office
     ============================================================ */

  function buildPostOffice() {
    const group = new THREE.Group()

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.72, 0.52, 36), stoneMat)
    base.position.y = 0.26
    group.add(base)

    const bodyMat = mat({ color: 0xd9552f, roughness: 0.55, metalness: 0.12 })
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.08, 2.36, 4.55, 40), bodyMat)
    body.position.y = 2.8
    group.add(body)

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.52, 2.34, 0.42, 40), orangeDeep)
    cap.position.y = 5.28
    group.add(cap)

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.3, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      mat({ color: 0xc84725, roughness: 0.6, metalness: 0.1 }),
    )
    dome.scale.y = 0.6
    dome.position.y = 5.47
    group.add(dome)
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), orangeMat)
    finial.position.y = 6.9
    group.add(finial)

    const slot = new THREE.Mesh(box(2.0, 0.3, 0.24, 2, 0.08), slateMat)
    slot.position.set(0, 3.62, 2.15)
    group.add(slot)

    const signTex = canvasTexture(512, 144, (g, w, h) => {
      g.fillStyle = '#f7f1e3'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#c84725'
      g.lineWidth = 10
      g.strokeRect(6, 6, w - 12, h - 12)
      g.fillStyle = '#1b1c20'
      g.font = `800 64px ${FONT_DISPLAY}`
      g.textBaseline = 'middle'
      g.fillText('邮局', 34, h / 2 + 2)
      g.fillStyle = '#c84725'
      g.font = `600 26px ${FONT_MONO}`
      g.textAlign = 'right'
      g.fillText('CONTACT', w - 34, h / 2 + 2)
      g.textAlign = 'left'
    })
    const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.74), mat({ map: signTex.texture, roughness: 0.8 }))
    signPlane.position.set(0, 4.55, 2.28)
    signPlane.castShadow = false
    group.add(signPlane)

    // giant leaning letter in front
    const letterTex = canvasTexture(768, 512, (g, w, h) => {
      g.fillStyle = '#f7f1e4'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = 'rgba(140,118,86,0.35)'
      g.lineWidth = 3
      g.strokeRect(16, 16, w - 32, h - 32)
      // address lines
      g.strokeStyle = 'rgba(60,56,50,0.3)'
      g.lineWidth = 4
      for (let i = 0; i < 3; i++) {
        g.beginPath()
        g.moveTo(56, 120 + i * 46)
        g.lineTo(330, 120 + i * 46)
        g.stroke()
      }
      // stamp
      g.fillStyle = '#ff5a36'
      g.fillRect(w - 154, 52, 96, 118)
      g.fillStyle = '#fff6ea'
      g.font = `700 42px ${FONT_MONO}`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('’26', w - 106, 112)
      g.textAlign = 'left'
      g.fillStyle = '#17181b'
      g.font = `800 96px ${FONT_DISPLAY}`
      g.fillText('Let’s', 52, 288)
      g.fillText('talk.', 52, 382)
      g.fillStyle = '#c84725'
      g.font = `600 28px ${FONT_MONO}`
      g.fillText('17365926304@163.com', 56, 462)
    })
    const letter = new THREE.Group()
    letter.position.set(0.2, 1.42, 2.72)
    letter.rotation.x = -0.2
    letter.rotation.z = -0.07
    group.add(letter)
    const sheet = new THREE.Mesh(box(3.05, 2.05, 0.1, 3, 0.05), paperMat)
    letter.add(sheet)
    const letterFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 1.9),
      mat({ map: letterTex.texture, roughness: 0.85 }),
    )
    letterFace.position.set(0, 0, 0.056)
    letterFace.castShadow = false
    letter.add(letterFace)

    // little flag on the side
    const flagPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 10), darkMetal)
    flagPost.position.set(2.52, 4.55, 0.2)
    group.add(flagPost)
    const flagShape = new THREE.Shape()
    flagShape.moveTo(0, 0)
    flagShape.lineTo(0.72, -0.22)
    flagShape.lineTo(0, -0.44)
    flagShape.closePath()
    const flag = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), mat({ color: 0xf3e5c9, roughness: 0.8, side: THREE.DoubleSide }))
    flag.position.set(2.54, 5.2, 0.2)
    group.add(flag)

    return shadowed(group)
  }

  const contactStation = worldStations.find((st) => st.id === 'contact')!
  addToScene(buildPostOffice(), contactStation.x, contactStation.z, 2.35)

  /* ============================================================
     Assistant kiosk — a little counter robot with a speech bubble
     ============================================================ */

  function buildAssistantKiosk() {
    const group = new THREE.Group()

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.72, 0.36, 32), stoneMat)
    base.position.y = 0.18
    group.add(base)
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.34, 1.5, 32), creamMat)
    body.position.y = 1.11
    group.add(body)
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.26, 0.18, 32), orangeMat)
    band.position.y = 1.84
    group.add(band)
    const counter = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.1, 32), woodMat)
    counter.position.y = 1.95
    group.add(counter)

    const head = new THREE.Mesh(box(1.52, 1.14, 1.14, 5, 0.26), paperMat)
    head.position.set(0, 2.72, 0.05)
    group.add(head)
    const faceTex = canvasTexture(512, 320, (g, w) => {
      g.fillStyle = '#13161b'
      g.fillRect(0, 0, w, 320)
      g.fillStyle = '#ffac6b'
      for (const [x,y,r] of [[238,172,129],[378,76,47]] as const) {
        g.beginPath()
        g.moveTo(x,y-r)
        g.quadraticCurveTo(x+9,y-9,x+r,y)
        g.quadraticCurveTo(x+9,y+9,x,y+r)
        g.quadraticCurveTo(x-9,y+9,x-r,y)
        g.quadraticCurveTo(x-9,y-9,x,y-r)
        g.fill()
      }
    })
    const faceMat = mat({
      map: faceTex.texture,
      emissiveMap: faceTex.texture,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
      roughness: 0.4,
      metalness: 0.1,
    })
    glow(faceMat, 0.45, 1.3)
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.8), faceMat)
    face.position.set(0, 2.74, 0.634)
    face.castShadow = false
    group.add(face)

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), darkMetal)
    antenna.position.set(0, 3.4, 0)
    group.add(antenna)
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 14, 10),
      mat({ color: 0xff8a5f, emissive: 0xff7a4e, emissiveIntensity: 0.6, roughness: 0.4 }),
    )
    bulb.position.set(0, 3.72, 0)
    group.add(bulb)

    const bubbleTex = canvasTexture(512, 320, (g, w) => {
      g.fillStyle = '#fbf7ee'
      roundRect(g, 26, 20, w - 52, 216, 58)
      g.fill()
      g.beginPath()
      g.moveTo(140, 230)
      g.lineTo(120, 292)
      g.lineTo(214, 236)
      g.closePath()
      g.fill()
      g.fillStyle = '#ff5a36'
      for (const cx of [172, 256, 340]) {
        g.beginPath()
        g.arc(cx, 128, 22, 0, Math.PI * 2)
        g.fill()
      }
    })
    const bubbleMat = mat({ map: bubbleTex.texture, transparent: true, roughness: 0.8, side: THREE.DoubleSide })
    const bubble = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.25), bubbleMat)
    bubble.position.set(0.25, 4.35, 0.1)
    bubble.castShadow = false
    group.add(bubble)

    return { group: shadowed(group), bubble }
  }

  const assistantStation = worldStations.find((item) => item.id === 'assistant')!
  const assistantKiosk = buildAssistantKiosk()
  addToScene(assistantKiosk.group, assistantStation.x, assistantStation.z, -0.34)

  /* ============================================================
     The finished headphones model, brought out as a plaza sculpture
     ============================================================ */

  ;(() => {
    const group = new THREE.Group()
    group.position.set(9.5, 0, 2.5)
    group.scale.setScalar(.70)
    group.rotation.y = -0.6
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.95, 0.4, 36), stoneMat)
    plinth.position.y = 0.2
    group.add(plinth)
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.58, 0.12, 36), creamMat)
    slab.position.y = 0.46
    group.add(slab)
    scene.add(group)
    shadowed(group)
    ;(async () => {
      try {
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
        const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
        if (disposed) return
        const loader = new GLTFLoader()
        loader.setMeshoptDecoder(MeshoptDecoder)
        loader.load(
          headphonesUrl,
          (gltf) => {
            if (disposed) return
            const root = gltf.scene
            const bounds = new THREE.Box3().setFromObject(root)
            const size = bounds.getSize(new THREE.Vector3())
            const center = bounds.getCenter(new THREE.Vector3())
            const scale = 2.75 / size.y
            root.scale.setScalar(scale)
            root.position.set(-center.x * scale, 0.52 - bounds.min.y * scale, -center.z * scale)
            root.traverse((object) => {
              const mesh = object as Three.Mesh
              if (mesh.isMesh) {
                mesh.castShadow = true
                mesh.receiveShadow = true
              }
            })
            group.add(root)
            needsRender = true
          },
          undefined,
          (error) => {
            console.warn('Headphones model unavailable for the island sculpture.', error)
          },
        )
      } catch (error) {
        console.warn('Headphones model could not be loaded.', error)
      }
    })()
  })()


  /* ============================================================
     Lighthouse — day / night switch and night beacon
     ============================================================ */

  const lighthouse = (() => {
    const station = worldStations.find((st) => st.id === 'lamp')!
    const group = new THREE.Group()

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.45, 0.9, 36), stoneMat)
    plinth.position.y = 0.45
    group.add(plinth)

    const towerTex = canvasTexture(256, 1024, (g, w, h) => {
      const bands = 6
      for (let i = 0; i < bands; i++) {
        g.fillStyle = i % 2 === 0 ? '#f4eddc' : '#e25532'
        g.fillRect(0, (i / bands) * h, w, h / bands + 1)
      }
      g.fillStyle = 'rgba(0,0,0,0.05)'
      for (let i = 0; i < 60; i++) g.fillRect(0, rnd() * h, w, 1 + rnd() * 3)
    })
    const towerMat = mat({ map: towerTex.texture, roughness: 0.82, metalness: 0.02 })
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.38, 12.4, 40), towerMat)
    tower.position.y = 7.1
    group.add(tower)

    // door + slim lit windows
    const door = new THREE.Mesh(box(1.2, 2.2, 0.34, 3, 0.08), woodDark)
    door.position.set(0, 1.7, 2.14)
    group.add(door)
    const step = new THREE.Mesh(box(1.9, 0.24, 1.0, 2, 0.06), stoneMat)
    step.position.set(0, 0.9, 2.9)
    group.add(step)
    for (const [wy, r] of [[5.2, 2.0], [8.1, 1.76], [10.8, 1.56]] as [number, number][]) {
      const w = new THREE.Mesh(box(0.5, 0.9, 0.14, 2, 0.05), warmWindow2)
      w.position.set(0, wy, r - 0.02)
      w.castShadow = false
      group.add(w)
    }

    // gallery, lantern room, roof
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.1, 0.36, 32), slateMat)
    deck.position.y = 13.46
    group.add(deck)
    const rail = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.06, 8, 40), darkMetal)
    rail.rotation.x = Math.PI / 2
    rail.position.y = 14.33
    group.add(rail)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.86, 8), darkMetal)
      post.position.set(Math.cos(a) * 2.18, 13.9, Math.sin(a) * 2.18)
      group.add(post)
    }

    const lanternMat = mat({
      color: 0xfff1d0,
      emissive: 0xffc57a,
      emissiveIntensity: 0.2,
      roughness: 0.3,
      metalness: 0.1,
    })
    glow(lanternMat, 0.2, 1.85)
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 1.85, 24), lanternMat)
    lantern.position.y = 14.55
    group.add(lantern)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.9, 0.1), slateMat)
      mullion.position.set(Math.cos(a) * 1.23, 14.55, Math.sin(a) * 1.23)
      mullion.rotation.y = -a
      group.add(mullion)
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.66, 1.35, 32), orangeDeep)
    roof.position.y = 16.15
    group.add(roof)
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), darkMetal)
    finial.position.y = 16.95
    group.add(finial)
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8), darkMetal)
    rod.position.y = 17.4
    group.add(rod)

    // Rotating beacon (pivot, spotlight, additive beam cone)
    const beacon = new THREE.Group()
    beacon.position.set(0, 14.6, 0)
    group.add(beacon)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe4b5,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
    const beamGeo = new THREE.ConeGeometry(5.6, 46, 24, 1, true)
    beamGeo.translate(0, -23, 0)
    beamGeo.rotateX(-Math.PI / 2)
    const beam = new THREE.Mesh(beamGeo, beamMat)
    beacon.add(beam)
    const beamLight = new THREE.SpotLight(0xffe4b5, 0, 120, 0.24, 0.7, 1.4)
    beamLight.position.set(0, 0, 0)
    const beamTarget = new THREE.Object3D()
    beamTarget.position.set(0, -1, 40)
    beacon.add(beamLight, beamTarget)
    beamLight.target = beamTarget

    const beaconLight = new THREE.PointLight(0xffc27a, 0, 110, 1.8)
    beaconLight.position.set(0, 15.4, 0)
    group.add(beaconLight)

    addToScene(group, station.x, station.z, 0)
    shadowed(group)
    lantern.castShadow = false
    return { beacon, beamMat, beamLight, beaconLight, lanternMat }
  })()

  /* ============================================================
     Windmill, pier & boat (scenery)
     ============================================================ */

  const windmill = (() => {
    const group = new THREE.Group()
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.5, 6.2, 20), creamMat)
    tower.position.y = 3.1
    group.add(tower)
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.3, 20), terracotta)
    cap.position.y = 6.85
    group.add(cap)
    const doorm = new THREE.Mesh(box(0.7, 1.3, 0.2, 2, 0.05), woodDark)
    doorm.position.set(0, 0.72, 1.36)
    group.add(doorm)
    const hub = new THREE.Group()
    hub.position.set(0, 5.2, 1.55)
    group.add(hub)
    const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), darkMetal)
    hub.add(hubCap)
    const bladeMat = mat({ color: 0xf4eddc, roughness: 0.8, side: THREE.DoubleSide })
    for (let i = 0; i < 4; i++) {
      const bladePivot = new THREE.Group()
      bladePivot.rotation.z = (i / 4) * Math.PI * 2
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.52, 4.2, 0.1), bladeMat)
      blade.position.y = 2.3
      bladePivot.add(blade)
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.12), orangeMat)
      tip.position.y = 4.1
      bladePivot.add(tip)
      hub.add(bladePivot)
    }
    group.position.set(-36, 0, 12.5)
    group.rotation.y = 1.9
    scene.add(group)
    shadowed(group)
    spinners.push({ obj: hub, axis: 'z', speed: 0.55 })
    return group
  })()
  void windmill

  const pierBoat = (() => {
    const group = new THREE.Group()
    group.position.set(49.5, 0, 8.5)
    group.rotation.y = 0.1
    const deck = new THREE.Mesh(box(19, 0.26, 2.1, 2, 0.06), woodMat)
    deck.position.set(9.5, 0.62, 0)
    group.add(deck)
    for (let i = 0; i < 4; i++) {
      for (const sz of [-0.85, 0.85]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 8.6, 10), woodDark)
        post.position.set(1.5 + i * 5.2, -3.55, sz)
        group.add(post)
      }
    }
    // bollard + coil
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 12), darkMetal)
    bollard.position.set(18.2, 1.02, 0.5)
    group.add(bollard)
    scene.add(group)

    const boat = new THREE.Group()
    boat.position.set(70.5, -6.85, 11.0)
    boat.rotation.y = 0.35
    scene.add(boat)
    const hull = new THREE.Mesh(box(3.6, 0.72, 1.5, 4, 0.28), mat({ color: 0xf1e8d6, roughness: 0.6, metalness: 0.05 }))
    hull.position.y = 0.12
    boat.add(hull)
    const stripe = new THREE.Mesh(box(3.66, 0.22, 1.54, 2, 0.08), orangeMat)
    stripe.position.y = 0.28
    boat.add(stripe)
    const cabin = new THREE.Mesh(box(1.1, 0.62, 0.9, 3, 0.16), creamMat)
    cabin.position.set(-0.4, 0.72, 0)
    boat.add(cabin)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), darkMetal)
    mast.position.set(0.4, 1.7, 0)
    boat.add(mast)
    const sailShape = new THREE.Shape()
    sailShape.moveTo(0, 0)
    sailShape.lineTo(1.55, 0)
    sailShape.lineTo(0, 2.05)
    sailShape.closePath()
    const sail = new THREE.Mesh(
      new THREE.ShapeGeometry(sailShape),
      mat({ color: 0xff5a36, roughness: 0.8, side: THREE.DoubleSide }),
    )
    sail.position.set(0.46, 1.25, 0)
    sail.rotation.y = 0.25
    boat.add(sail)
    return { boat }
  })()
  void pierBoat

  /* ============================================================
     Trees, rocks, street lamps (instanced)
     ============================================================ */

  const colliders: { x: number; z: number; r: number }[] = worldStations.map((st) => ({ x: st.x, z: st.z, r: st.radius }))
  colliders.push({ x: -36, z: 12.5, r: 2.2 }, { x: 48.8, z: 8.5, r: 2.6 }, { x: 9.5, z: 2.5, r: 2.3 })

  interface TreeSpot {
    x: number
    z: number
    scale: number
    type: 0 | 1
    tone: number
  }
  const treeSpots: TreeSpot[] = []
  {
    let attempts = 0
    while (treeSpots.length < 78 && attempts++ < 6000) {
      const x = (rnd() * 2 - 1) * (HW - 8)
      const z = (rnd() * 2 - 1) * (HZ - 8)
      if (!insideRounded(x, z, HW - 8, HZ - 8, EDGE - 8)) continue
      if (distToRoad(x, z) < 5.4) continue
      if (worldStations.some((st) => Math.hypot(x - st.x, z - st.z) < st.radius + 4.4)) continue
      if (Math.hypot(x - carStart.x, z - carStart.z) < 8) continue
      if (Math.hypot(x + 36, z - 12.5) < 5.5 || Math.hypot(x - 48.5, z - 8.5) < 6 || Math.hypot(x - 9.5, z - 2.5) < 5.2) continue
      if (treeSpots.some((t) => Math.hypot(t.x - x, t.z - z) < 2.7)) continue
      // keep a lazy bias toward the outer belt, where a forest reads best
      const outer = Math.hypot(x / HW, z / HZ)
      if (outer < 0.62 && rnd() < 0.6) continue
      treeSpots.push({
        x,
        z,
        scale: 0.8 + rnd() * 0.6,
        type: rnd() > 0.4 ? 1 : 0,
        tone: rnd(),
      })
    }
  }

  {
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.27, 1.7, 6)
    trunkGeo.translate(0, 0.85, 0)
    const pineGeo = new THREE.ConeGeometry(1.22, 2.85, 7)
    pineGeo.translate(0, 2.55, 0)
    const roundGeo = new THREE.IcosahedronGeometry(1.34, 1)
    roundGeo.scale(1, 1.05, 1)
    roundGeo.translate(0, 2.7, 0)

    const trunkMat = mat({ color: 0x6f4d33, roughness: 0.95 })
    const leafMat = mat({ color: 0xffffff, roughness: 0.9, metalness: 0 })
    const pines = treeSpots.filter((t) => t.type === 0)
    const rounds = treeSpots.filter((t) => t.type === 1)
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length)
    const pineMesh = new THREE.InstancedMesh(pineGeo, leafMat, Math.max(1, pines.length))
    const roundMesh = new THREE.InstancedMesh(roundGeo, leafMat.clone(), Math.max(1, rounds.length))
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    const pineTones = [0x3f7d50, 0x4a8a58, 0x39724a, 0x568f5d]
    const roundTones = [0x5a9960, 0x6ba668, 0x4f8d58, 0x7cae6b]

    treeSpots.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z)
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0)
      dummy.scale.setScalar(t.scale)
      dummy.updateMatrix()
      trunks.setMatrixAt(i, dummy.matrix)
      if (insideRounded(t.x, t.z, RIDE_X + 2, RIDE_Z + 2, RIDE_R + 2)) {
        colliders.push({ x: t.x, z: t.z, r: 0.8 * t.scale })
      }
    })
    pines.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z)
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0)
      dummy.scale.setScalar(t.scale)
      dummy.updateMatrix()
      pineMesh.setMatrixAt(i, dummy.matrix)
      color.setHex(pineTones[Math.floor(t.tone * pineTones.length)]!)
      pineMesh.setColorAt(i, color)
    })
    rounds.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z)
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0)
      dummy.scale.set(t.scale, t.scale * (0.9 + t.tone * 0.25), t.scale)
      dummy.updateMatrix()
      roundMesh.setMatrixAt(i, dummy.matrix)
      color.setHex(roundTones[Math.floor(t.tone * roundTones.length)]!)
      roundMesh.setColorAt(i, color)
    })
    for (const mesh of [trunks, pineMesh, roundMesh]) {
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      scene.add(mesh)
    }
  }

  // Rocks along the coast and parks.
  {
    const rockGeo = new THREE.DodecahedronGeometry(0.95, 0)
    const rockMat = mat({ color: 0xffffff, roughness: 0.92, metalness: 0.02 })
    const rocks: { x: number; z: number; s: number; rot: number; tone: number }[] = []
    let attempts = 0
    while (rocks.length < 30 && attempts++ < 1400) {
      const x = (rnd() * 2 - 1) * (HW - 6)
      const z = (rnd() * 2 - 1) * (HZ - 6)
      if (!insideRounded(x, z, HW - 6, HZ - 6, EDGE - 6)) continue
      if (distToRoad(x, z) < 4.4) continue
      if (worldStations.some((st) => Math.hypot(x - st.x, z - st.z) < st.radius + 3.4)) continue
      if (Math.hypot(x - carStart.x, z - carStart.z) < 7) continue
      if (Math.hypot(x - 48.5, z - 8.5) < 7 || Math.hypot(x - 9.5, z - 2.5) < 4.6 || Math.hypot(x + 36, z - 12.5) < 4.5) continue
      if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 3.2)) continue
      const s = 0.5 + rnd() * 1.0
      rocks.push({ x, z, s, rot: rnd() * Math.PI * 2, tone: rnd() })
      if (insideRounded(x, z, RIDE_X + 2, RIDE_Z + 2, RIDE_R + 2)) colliders.push({ x, z, r: 0.75 * s })
    }
    const mesh = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length)
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    const tones = [0x9a958a, 0xa8a294, 0x85837c, 0xb3ab9b]
    rocks.forEach((r, i) => {
      dummy.position.set(r.x, 0.28 * r.s, r.z)
      dummy.rotation.set(r.tone * 0.6, r.rot, r.tone * 0.4)
      dummy.scale.set(r.s * 1.15, r.s * 0.8, r.s)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      color.setHex(tones[Math.floor(r.tone * tones.length)]!)
      mesh.setColorAt(i, color)
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    scene.add(mesh)
  }

  // Street lamps along the loop road.
  const lampGlowMat = mat({ color: 0xfff2d8, emissive: 0xffc37a, emissiveIntensity: 0.05, roughness: 0.5 })
  glow(lampGlowMat, 0.05, 2.2)
  {
    const spots: [number, number][] = []
    for (let i = 0; i < loopSamples.length; i += 12) {
      const p = loopSamples[i]!
      const q = loopSamples[(i + 4) % loopSamples.length]!
      const dx = q[0] - p[0]
      const dz = q[1] - p[1]
      const len = Math.hypot(dx, dz) || 1
      // outward normal from the island centre
      let nx = -dz / len
      let nz = dx / len
      if (nx * p[0] + nz * p[1] < 0) {
        nx = -nx
        nz = -nz
      }
      const lx = p[0] + nx * 4.4
      const lz = p[1] + nz * 4.4
      if (worldStations.some((st) => Math.hypot(lx - st.x, lz - st.z) < st.radius + 3.6)) continue
      if (spots.some(([sx, sz]) => Math.hypot(sx - lx, sz - lz) < 9)) continue
      spots.push([lx, lz])
    }
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 3.3, 8)
    poleGeo.translate(0, 1.65, 0)
    const poleMat = mat({ color: 0x2c2e33, roughness: 0.5, metalness: 0.5 })
    const bulbGeo = new THREE.SphereGeometry(0.24, 14, 10)
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, spots.length)
    const bulbs = new THREE.InstancedMesh(bulbGeo, lampGlowMat, spots.length)
    const dummy = new THREE.Object3D()
    spots.forEach(([x, z], i) => {
      dummy.position.set(x, 0, z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      poles.setMatrixAt(i, dummy.matrix)
      dummy.position.set(x, 3.35, z)
      dummy.updateMatrix()
      bulbs.setMatrixAt(i, dummy.matrix)
    })
    poles.castShadow = true
    poles.receiveShadow = true
    scene.add(poles, bulbs)
  }

  // Fireflies: warm points drifting over the grass once it gets dark.
  const fireflySeeds: { x: number; z: number; y: number; phase: number; speed: number; radius: number }[] = []
  const fireflyGeo = new THREE.BufferGeometry()
  {
    const count = reduced ? 0 : software ? 52 : 82
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const angle = rnd() * Math.PI * 2
      const rad = 3 + rnd() * 39
      const x = Math.cos(angle) * rad
      const z = Math.sin(angle) * rad * 0.66
      const y = 0.7 + rnd() * 3.4
      positions[i * 3] = x
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = z
      fireflySeeds.push({ x, z, y, phase: rnd() * Math.PI * 2, speed: 0.25 + rnd() * 0.5, radius: 1.0 + rnd() * 2.2 })
    }
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  }
  const fireflyTex = canvasTexture(64, 64, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    grad.addColorStop(0, 'rgba(255,246,200,1)')
    grad.addColorStop(0.35, 'rgba(255,220,140,0.7)')
    grad.addColorStop(1, 'rgba(255,190,90,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  }).texture
  const fireflyMat = new THREE.PointsMaterial({
    map: fireflyTex,
    size: 0.95,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffe2a0,
    sizeAttenuation: true,
  })
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat)
  scene.add(fireflies)

  /* ============================================================
     The car
     ============================================================ */

  const car = (() => {
    const group = new THREE.Group()
    const bodyMat = mat({ color: 0xf25a2c, roughness: 0.32, metalness: 0.34, envMapIntensity: 0.8 })
    const glassMat = mat({ color: 0x1c2a33, roughness: 0.12, metalness: 0.55, envMapIntensity: 1.0 })
    const tyreMat = mat({ color: 0x151619, roughness: 0.92, metalness: 0.02 })
    const hubMat = mat({ color: 0xd9d2c2, roughness: 0.45, metalness: 0.5 })
    const bumperMat = mat({ color: 0xd9d4ca, roughness: 0.5, metalness: 0.4 })

    // Lower body: a side silhouette extruded across the width, then turned to face forward (-z).
    const bodyShape = new THREE.Shape()
    bodyShape.moveTo(-1.28, 0.24)
    bodyShape.lineTo(-1.34, 0.5)
    bodyShape.quadraticCurveTo(-1.33, 0.68, -1.14, 0.71)
    bodyShape.lineTo(-0.62, 0.74)
    bodyShape.lineTo(0.86, 0.74)
    bodyShape.quadraticCurveTo(1.18, 0.71, 1.3, 0.52)
    bodyShape.lineTo(1.34, 0.34)
    bodyShape.quadraticCurveTo(1.32, 0.18, 1.14, 0.18)
    bodyShape.lineTo(-1.1, 0.18)
    bodyShape.quadraticCurveTo(-1.28, 0.18, -1.28, 0.24)
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 1.16,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.06,
      bevelThickness: 0.12,
      curveSegments: 12,
      steps: 1,
    })
    bodyGeo.translate(0, 0, -0.58)
    bodyGeo.rotateY(Math.PI / 2)
    const body = new THREE.Mesh(bodyGeo, bodyMat)
    group.add(body)

    // Glasshouse: a trapezoid that reads as a wrap-around window band.
    const cabinShape = new THREE.Shape()
    cabinShape.moveTo(-0.64, 0.7)
    cabinShape.lineTo(-0.2, 1.02)
    cabinShape.quadraticCurveTo(-0.12, 1.07, 0.0, 1.07)
    cabinShape.lineTo(0.2, 1.07)
    cabinShape.quadraticCurveTo(0.3, 1.06, 0.38, 0.99)
    cabinShape.lineTo(0.66, 0.7)
    cabinShape.closePath()
    const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
      depth: 1.12,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.03,
      bevelThickness: 0.05,
      curveSegments: 10,
      steps: 1,
    })
    cabinGeo.translate(0, 0, -0.56)
    cabinGeo.rotateY(Math.PI / 2)
    const cabin = new THREE.Mesh(cabinGeo, glassMat)
    group.add(cabin)

    const roof = new THREE.Mesh(box(0.96, 0.085, 0.62, 3, 0.04), bodyMat)
    roof.position.set(0, 1.115, -0.04)
    group.add(roof)

    // Bumpers and a little chrome grille
    for (const sz of [-1.34, 1.35]) {
      const bumper = new THREE.Mesh(box(1.12, 0.12, 0.12, 2, 0.04), bumperMat)
      bumper.position.set(0, 0.29, sz)
      group.add(bumper)
    }
    const grille = new THREE.Mesh(box(0.62, 0.11, 0.05, 2, 0.03), darkMetal)
    grille.position.set(0, 0.48, -1.375)
    group.add(grille)
    const plate = new THREE.Mesh(box(0.5, 0.13, 0.03, 2, 0.02), paperMat)
    plate.position.set(0, 0.42, 1.38)
    group.add(plate)

    const trim = (x:number, y:number, z:number, w:number, h:number, d:number, material:Three.Material) => {
      const piece = new THREE.Mesh(box(w,h,d,2,Math.min(.03,h*.4)),material)
      piece.position.set(x,y,z)
      group.add(piece)
    }
    const ivory = mat({color:0xfff1c1, roughness:.42})
    for (const sign of [-1,1]) {
      trim(sign*.11,1.16,-.04,.15,.014,.59,ivory)
      trim(sign*.11,.798,-.87,.15,.014,.43,ivory)
      trim(sign*.11,.799,.84,.15,.014,.55,ivory)
      trim(sign*.46,.827,1.12,.055,.23,.12,darkMetal)
      trim(sign*.695,.59,0,.035,.085,1.9,ivory)
      trim(sign*.35,.185,1.389,.185,.125,.16,hubMat)
      trim(sign*.35,.185,1.47,.13,.09,.02,tyreMat)
    }
    trim(0,.963,1.135,1.55,.072,.24,darkMetal)
    trim(0,.972,1.255,1.54,.043,.023,bodyMat)
    trim(0,.56,1.383,1.31,.19,.08,darkMetal)

    for (const sx of [-0.74, 0.74]) {
      const mirror = new THREE.Mesh(box(0.13, 0.1, 0.17, 2, 0.04), bodyMat)
      mirror.position.set(sx, 0.85, -0.36)
      group.add(mirror)
    }

    const headMat = mat({ color: 0xffe1ae, emissive: 0xffc97a, emissiveIntensity: 0.35, roughness: 0.3 })
    const tailMat = mat({ color: 0xd9431f, emissive: 0xff4a1f, emissiveIntensity: 0.35, roughness: 0.4 })
    for (const sx of [-0.42, 0.42]) {
      const head = new THREE.Mesh(box(0.26, 0.14, 0.05, 2, 0.04), headMat)
      head.position.set(sx, 0.56, -1.394)
      group.add(head)
      const tail = new THREE.Mesh(box(0.37, 0.095, 0.05, 2, 0.03), tailMat)
      tail.position.set(sx, 0.56, 1.433)
      group.add(tail)
    }

    const wheels: Three.Group[] = []
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.27, 26)
    const hubGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.29, 20)
    for (const sx of [-0.74, 0.74]) {
      for (const sz of [-0.8, 0.8]) {
        const wheel = new THREE.Group()
        wheel.position.set(sx, 0.36, sz)
        const tyre = new THREE.Mesh(wheelGeo, tyreMat)
        tyre.rotation.z = Math.PI / 2
        wheel.add(tyre)
        const hub = new THREE.Mesh(hubGeo, hubMat)
        hub.rotation.z = Math.PI / 2
        wheel.add(hub)
        group.add(wheel)
        wheels.push(wheel)
      }
    }

    // boost flames
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffa055,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const flames: Three.Mesh[] = []
    for (const sx of [-0.34, 0.34]) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.85, 10, 1, true), flameMat)
      flame.rotation.x = Math.PI / 2
      flame.position.set(sx, 0.36, 1.62)
      group.add(flame)
      flames.push(flame)
    }

    // soft contact shadow under the car
    const contactTex = canvasTexture(128, 128, (g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2)
      grad.addColorStop(0, 'rgba(10,10,10,0.5)')
      grad.addColorStop(0.65, 'rgba(10,10,10,0.2)')
      grad.addColorStop(1, 'rgba(10,10,10,0)')
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
    }).texture
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 4.4),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.55 }),
    )
    contact.rotation.x = -Math.PI / 2
    contact.position.y = 0.035
    group.add(contact)

    const headlight = new THREE.SpotLight(0xffd9a6, 0, 34, 0.58, 0.75, 1.5)
    headlight.position.set(0, 0.56, -1.25)
    const headTarget = new THREE.Object3D()
    headTarget.position.set(0, 0.1, -14)
    group.add(headlight, headTarget)
    headlight.target = headTarget

    group.scale.setScalar(1.28)
    shadowed(group)
    const lightPool = (color:number) => new THREE.MeshBasicMaterial({
      color, map: fireflyTex, transparent:true, depthWrite:false, opacity:0, blending:THREE.AdditiveBlending
    })
    const headGlow = lightPool(0xfff0ca)
    const tailGlow = lightPool(0xff381e)
    for (const side of [-1,1]) {
      for (const front of [true,false]) {
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(front?2.7:1.45,front?6.5:1.9), front?headGlow:tailGlow)
        pool.rotation.x = -Math.PI/2
        pool.position.set(side*(front ? .74 : .46),.045,front?-3.45:1.65)
        group.add(pool)
      }
    }
    scene.add(group)
    return { group, headGlow, tailGlow, wheels, headMat, tailMat, headlight, flameMat, flames }
  })()

  /* ============================================================
     Driving state and frame loop
     ============================================================ */

  // Reuse a bounded set of particles for tyre dust and the boost trail.
  const wake = Array.from({length:software?44:88},()=>({life:0,vx:0,vz:0}))
  const wakeGeo = new THREE.BufferGeometry()
  const coords = new THREE.BufferAttribute(new Float32Array(wake.length*3),3)
  const shades = new THREE.BufferAttribute(new Float32Array(wake.length*3),3)
  wakeGeo.setAttribute('position',coords)
  wakeGeo.setAttribute('color',shades)
  const wakeMat = new THREE.PointsMaterial({map:fireflyTex,size:.5,transparent:true,vertexColors:true,
    depthWrite:false,blending:THREE.AdditiveBlending})
  const plume = new THREE.Points(wakeGeo,wakeMat)
  plume.frustumCulled=false
  scene.add(plume)
  let nextParticle=0, pending=0
  function tyreTrail(dt:number) {
    if (reduced) return
    const force=Math.min(1,Math.abs(speed)/13)
    pending+=dt*force*(45+boostMix*62)
    const sin=Math.sin(heading), cos=Math.cos(heading)
    while (pending>=1) {
      const i=nextParticle++ % wake.length, p=wake[i]!
      const side=(i%2?1:-1)*(.76+rnd()*.18)
      coords.setXYZ(i,carX+sin*1.48+cos*side,.16,carZ+cos*1.48-sin*side)
      p.life=.72+rnd()*.28
      p.vx=sin*boostMix*4+(rnd()-.5)*1.9
      p.vz=cos*boostMix*4+(rnd()-.5)*1.9
      pending--
    }
    let visible=false
    for (let i=0;i<wake.length;i++) {
      const p=wake[i]!
      if (p.life<=0) continue
      visible=true
      p.life=Math.max(0,p.life-dt*1.55)
      coords.setXYZ(i,coords.getX(i)+p.vx*dt,coords.getY(i)+.83*dt,coords.getZ(i)+p.vz*dt)
      const k=p.life*p.life*(.58+boostMix)
      shades.setXYZ(i,k,k*(.76-.38*boostMix),k*(.54-.44*boostMix))
    }
    plume.visible=visible
    wakeMat.size=.52+boostMix*.39
    coords.needsUpdate=shades.needsUpdate=visible
  }

  let carX: number = carStart.x
  let carZ: number = carStart.z
  let heading: number = carStart.heading
  let speed = 0
  let steerSmooth = 0
  let boostMix = 0
  let nearId: WorldStationId | null = null

  const clampToIsland = () => {
    const qx = Math.max(0, Math.abs(carX) - (RIDE_X - RIDE_R))
    const qz = Math.max(0, Math.abs(carZ) - (RIDE_Z - RIDE_R))
    const dist = Math.hypot(qx, qz)
    if (dist <= RIDE_R) return false
    if (qx > 0) carX = Math.sign(carX) * (RIDE_X - RIDE_R + qx * (RIDE_R / dist))
    if (qz > 0) carZ = Math.sign(carZ) * (RIDE_Z - RIDE_R + qz * (RIDE_R / dist))
    return true
  }

  let needsRender = true
  let width = 1
  let height = 1
  const resize = () => {
    needsRender = true
    width = host.clientWidth || 1
    height = host.clientHeight || 1
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  const camPos = new THREE.Vector3(46, 40, 68)
  const camLook = new THREE.Vector3(0, 0, -1)
  camera.fov = 38
  camera.position.copy(camPos)
  camera.lookAt(camLook)

  let last = performance.now()
  let raf = 0
  let nightMix = control.night() ? 1 : 0
  const tmp = new THREE.Vector3()

  const aspectZoom = () => {
    const a = width / Math.max(1, height)
    if (a < 0.82) return 1.5
    return a < 1.28 ? Math.min(1.45, 1.28 / a) : 1
  }

  function frame(now: number) {
    const dt = step(now, last)
    last = now

    // While a window covers the world, stop rendering: the DOM layer gets the
    // whole compositor and dragging / resizing stays glassy.
    const paused = control.paused()
    const still = reduced && !control.started()
    if ((paused || still) && !needsRender && nightMix === Number(control.night())) {
      raf = requestAnimationFrame(frame)
      return
    }

    needsRender = false
    const t = now / 1000
    const started = control.started()
    const driving = started && control.inputEnabled()

    /* ---- input ---- */
    let throttle = 0
    let steer = 0
    let boostKey = false
    if (driving) {
      const k = control.keys
      if (k.has('KeyW') || k.has('ArrowUp')) throttle += 1
      if (k.has('KeyS') || k.has('ArrowDown')) throttle -= 1
      if (k.has('KeyA') || k.has('ArrowLeft')) steer += 1
      if (k.has('KeyD') || k.has('ArrowRight')) steer -= 1
      boostKey = k.has('ShiftLeft') || k.has('ShiftRight') || control.boostTouch()
      if (Math.abs(control.stick.x) > 0.14) steer -= control.stick.x
      if (Math.abs(control.stick.y) > 0.14) throttle -= control.stick.y
      throttle = Math.max(-1, Math.min(1, throttle))
      steer = Math.max(-1, Math.min(1, steer))
    }

    /* ---- physics ---- */
    if (started) {
      const MAX_FWD = 13.5
      const MAX_BOOST = 21.5
      const MAX_REV = 5.0
      const wantBoost = throttle > 0 && boostKey
      boostMix = damp(boostMix, wantBoost ? 1 : 0, 6, dt)
      const maxF = MAX_FWD + (MAX_BOOST - MAX_FWD) * boostMix
      const accel = 13 + 13 * boostMix

      if (throttle > 0) speed += (speed < 0 ? 24 : accel) * throttle * dt
      else if (throttle < 0) speed += (speed > 0 ? 26 : 8.5) * throttle * dt
      else speed *= Math.exp(-1.65 * dt)
      if (speed > maxF) speed = damp(speed, maxF, 4, dt)
      speed = Math.max(-MAX_REV, Math.min(MAX_BOOST, speed))
      if (Math.abs(speed) < 0.015 && throttle === 0) speed = 0

      steerSmooth = damp(steerSmooth, steer, 7.5, dt)
      const speedRatio = Math.abs(speed) / MAX_BOOST
      const turnRate = 2.35 * Math.min(1, Math.abs(speed) / 2.6 + 0.2) * (1 - 0.22 * speedRatio)
      heading += steerSmooth * turnRate * (speed < 0 ? -1 : 1) * dt

      const fx = -Math.sin(heading)
      const fz = -Math.cos(heading)
      const stepLen = speed * dt
      const steps = Math.max(1, Math.ceil(Math.abs(stepLen) / 0.55))
      let hit = false
      for (let i = 0; i < steps && !hit; i++) {
        carX += (fx * stepLen) / steps
        carZ += (fz * stepLen) / steps
        if (clampToIsland()) hit = true
        for (let c = 0; c < colliders.length; c++) {
          const item = colliders[c]!
          const dx = carX - item.x
          const dz = carZ - item.z
          const min = item.r + CAR_R
          if (Math.abs(dx) > min || Math.abs(dz) > min) continue
          const d = Math.hypot(dx, dz)
          if (d < min) {
            if (d > 0.0001) {
              carX = item.x + (dx / d) * min
              carZ = item.z + (dz / d) * min
            } else {
              carZ = item.z + min
            }
            hit = true
            break
          }
        }
      }
      if (hit) speed *= 0.32
      clampToIsland()

      // nearest landmark
      let best: WorldStationId | null = null
      let bestDist = Infinity
      for (const station of worldStations) {
        const d = Math.hypot(carX - station.x, carZ - station.z)
        if (d < station.radius + 5.6 && d < bestDist) {
          bestDist = d
          best = station.id
        }
      }
      if (best !== nearId) {
        nearId = best
        control.onNear(best)
      }
    }

    control.onSpeed(Math.round(Math.abs(speed)*3.6))
    tyreTrail(dt)
    car.headGlow.opacity = nightMix*.88
    car.tailGlow.opacity = nightMix*.61 + (throttle < 0 ? .36 : 0)
    car.group.position.set(carX, 0, carZ)
    car.group.rotation.y = heading
    car.group.rotation.z = damp(car.group.rotation.z, -steerSmooth * 0.055 * Math.min(1, Math.abs(speed) / 5), 8, dt)
    const spin = (speed * dt) / 0.35
    for (const wheel of car.wheels) wheel.rotation.x -= spin
    car.flameMat.opacity = damp(car.flameMat.opacity, boostMix * 0.9, 10, dt)
    for (const flame of car.flames) flame.scale.setScalar(0.65 + boostMix * 0.6)
    car.headMat.emissiveIntensity = 0.35 + 1.5 * nightMix
    car.tailMat.emissiveIntensity = 0.35 + 0.9 * nightMix
    car.headlight.intensity = 26 * nightMix + 4 * boostMix

    /* ---- night / day blend ---- */
    nightMix = reduced || paused ? (control.night() ? 1 : 0) : damp(nightMix, control.night() ? 1 : 0, 2.6, dt)
    const mix = nightMix
    hemi.intensity = 0.88 - 0.46 * mix
    hemi.color.lerpColors(dayLight.hemiSky, nightLight.hemiSky, mix)
    hemi.groundColor.lerpColors(dayLight.hemiGround, nightLight.hemiGround, mix)
    sun.intensity = 2.55 - 1.85 * mix
    sun.color.lerpColors(dayLight.sun, nightLight.sun, mix)
    sun.position.lerpVectors(dayLight.sunPos, nightLight.sunPos, mix)
    renderer.toneMappingExposure = 1.04 - 0.13 * mix
    // The room environment is a strong ambient source; at night it has to fade too.
    scene.environmentIntensity = 0.32 - 0.27 * mix
    topMat.color.setScalar(1 - 0.16 * mix)
    seaMat.color.setRGB(1 - 0.52 * mix, 1 - 0.42 * mix, 1 - 0.2 * mix)
    cloudMat.color.setRGB(1 - 0.68 * mix, 1 - 0.64 * mix, 1 - 0.5 * mix)
    blobMat.opacity = 0.6 - 0.25 * mix
    for (const item of glows) item.mat.emissiveIntensity = item.day + (item.night - item.day) * mix

    if (!reduced) lighthouse.beacon.rotation.y += dt * 0.46
    lighthouse.beamMat.opacity = 0.15 * mix
    fireflyMat.opacity = .18 + .53 * mix
    fireflyMat.size = .27 + .38 * mix
    if (!reduced) {
      const attribute = fireflyGeo.attributes.position as Three.BufferAttribute
      const array = attribute.array as Float32Array
      for (let i = 0; i < fireflySeeds.length; i++) {
        const seed = fireflySeeds[i]!
        array[i * 3] = seed.x + Math.sin(t * seed.speed + seed.phase) * seed.radius
        array[i * 3 + 1] = seed.y + Math.sin(t * seed.speed * 1.7 + seed.phase * 1.3) * 0.35
        array[i * 3 + 2] = seed.z + Math.cos(t * seed.speed * 0.8 + seed.phase) * seed.radius
      }
      attribute.needsUpdate = true
    }
    lighthouse.beamLight.intensity = 520 * mix
    lighthouse.beaconLight.intensity = 150 * mix * (reduced ? 1 : 0.96 + 0.04 * Math.sin(t * 5.1))

    /* ---- ambient motion ---- */
    if (!reduced) {
      seaTex.offset.x += dt * 0.0045
      seaTex.offset.y += dt * 0.0028
      for (const cloud of clouds) {
        cloud.group.position.x += cloud.speed * dt
        if (cloud.group.position.x > cloud.wrap) cloud.group.position.x = -cloud.wrap - 18
      }
      for (const spinner of spinners) {
        spinner.obj.rotation[spinner.axis] += spinner.speed * dt
      }
      pierBoat.boat.position.y = -6.85 + Math.sin(t * 1.05) * 0.16
      pierBoat.boat.rotation.z = Math.sin(t * 0.82) * 0.045
      pierBoat.boat.rotation.x = Math.sin(t * 0.61) * 0.03
      assistantKiosk.bubble.position.y = 4.35 + Math.sin(t * 1.6) * 0.1
    }

    /* ---- camera ---- */
    const zoom = aspectZoom()
    if (!started) {
      const angle = reduced ? 0.62 : 0.62 + Math.sin(t * 0.07) * 0.16
      const gx = Math.sin(angle) * 82 * zoom
      const gz = Math.cos(angle) * 80 * zoom
      const gy = 41 * zoom
      camPos.x = reduced ? gx : damp(camPos.x, gx, 1.1, dt)
      camPos.y = reduced ? gy : damp(camPos.y, gy, 1.1, dt)
      camPos.z = reduced ? gz : damp(camPos.z, gz, 1.1, dt)
      camLook.x = reduced ? 0 : damp(camLook.x, 0, 1.1, dt)
      camLook.y = reduced ? .5 : damp(camLook.y, 0.5, 1.1, dt)
      camLook.z = damp(camLook.z, -1, 1.1, dt)
    } else {
      const fx = -Math.sin(heading)
      const fz = -Math.cos(heading)
      const dist = (18 + boostMix * 2.7) * zoom
      const gx = carX - fx * dist
      const gz = carZ - fz * dist
      const gy = (11.8 + boostMix * 0.65) * zoom
      const lookAhead = 4.55 + boostMix * 1.1
      if (reduced) {
        camPos.set(gx, gy, gz)
        camLook.set(carX + fx * lookAhead, 0.6, carZ + fz * lookAhead)
      } else {
        camPos.x = damp(camPos.x, gx, 3.4, dt)
        camPos.y = damp(camPos.y, gy, 3.4, dt)
        camPos.z = damp(camPos.z, gz, 4.0, dt)
        camLook.x = damp(camLook.x, carX + fx * lookAhead, 5.2, dt)
        camLook.y = damp(camLook.y, 0.7, 5.2, dt)
        camLook.z = damp(camLook.z, carZ + fz * lookAhead, 5.2, dt)
      }
    }
    const fovTarget = started ? 41 + boostMix * 4 : 38
    if (Math.abs(camera.fov - fovTarget) > 0.01) {
      camera.fov = reduced ? fovTarget : damp(camera.fov, fovTarget, 5, dt)
      camera.updateProjectionMatrix()
    }
    camera.position.copy(camPos)
    camera.lookAt(camLook)

    /* ---- floating labels ---- */
    for (const station of worldStations) {
      const el = labelEls[station.id]
      if (!el) continue
      tmp.set(station.x, station.height, station.z).project(camera)
      const sx = (tmp.x * 0.5 + 0.5) * width
      const sy = Math.max(111, (-tmp.y * 0.5 + 0.5) * height)
      const inFront = tmp.z > -1 && tmp.z < 1
      const onScreen = inFront && tmp.y < 1.22 && sx > 82 && sx < width - 82 && sy > 104 && sy < height - 84
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`
      const tabIndex = onScreen && started && driving ? 0 : -1
      if (el.tabIndex !== tabIndex) el.tabIndex = tabIndex
      el.style.opacity = onScreen && started ? '1' : '0'
      el.style.pointerEvents = onScreen && started ? 'auto' : 'none'
    }

    renderer.render(scene, camera)
    if (firstFrame) {
      firstFrame = false
      control.onReady()
    }
    raf = requestAnimationFrame(frame)
  }

  // Label elements are owned by WorldStage.vue and registered here by id.
  const labelEls: Partial<Record<WorldStationId, HTMLElement | null>> = {}
  function setLabel(id: WorldStationId, el: HTMLElement | null) {
    labelEls[id] = el
  }

  raf = requestAnimationFrame(frame)
  resize()

  if (import.meta.env.DEV) {
    ;(window as unknown as Record<string, unknown>).__worldDebug = {
      mapCanvas: mapTexture.canvas,
      keys: control.keys,
      teleport: (x: number, z: number, h?: number) => {
        carX = x
        carZ = z
        if (typeof h === 'number') heading = h
        speed = 0
      },
      state: () => ({
        carX,
        carZ,
        speed,
        heading,
        boost: boostMix,
        night: control.night(),
        mix: nightMix,
        hemi: hemi.intensity,
        sun: sun.intensity,
        exposure: renderer.toneMappingExposure,
        nearId,
        started: control.started(),
        inputEnabled: control.inputEnabled(),
      }),
    }
  }

  return {
    setLabel,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      scene.traverse((object) => {
        const mesh = object as Three.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
        for (const material of materials) {
          for (const key of Object.keys(material)) {
            const value = (material as unknown as Record<string, unknown>)[key]
            const texture = value as { isTexture?: boolean; dispose?: () => void } | null
            if (texture?.isTexture) texture.dispose?.()
          }
          material.dispose()
        }
      })
      env.dispose()
      renderer.dispose()
      if (import.meta.env.DEV) delete (window as unknown as Record<string, unknown>).__worldDebug
    },
  }
}
