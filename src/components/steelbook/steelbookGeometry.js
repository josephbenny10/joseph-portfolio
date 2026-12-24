import * as THREE from 'three'
import {
  CASE_WIDTH,
  CASE_HEIGHT,
  CORNER_RADIUS,
  CASE_BEVEL,
  RIM_WALL_WIDTH,
  DISC_OUTER_RADIUS,
} from './steelbookConstants'

/**
 * Create a centered rounded-rectangle THREE.Shape.
 */
export function createRoundedRectShape(width, height, radius) {
  const shape = new THREE.Shape()
  const hw = width / 2
  const hh = height / 2
  const r = Math.min(radius, hw, hh)

  shape.moveTo(-hw + r, -hh)
  shape.lineTo(hw - r, -hh)
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r)
  shape.lineTo(hw, hh - r)
  shape.quadraticCurveTo(hw, hh, hw - r, hh)
  shape.lineTo(-hw + r, hh)
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r)
  shape.lineTo(-hw, -hh + r)
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh)

  return shape
}

/**
 * Create a hollow rounded-rectangle frame shape for the raised SteelBook perimeter lip.
 */
export function createRoundedFrameShape(width, height, radius, wallWidth) {
  const outer = createRoundedRectShape(width, height, radius)
  const innerW = width - wallWidth * 2
  const innerH = height - wallWidth * 2
  const innerR = Math.max(0.01, radius - wallWidth * 0.75)

  const hole = new THREE.Path()
  const hw = innerW / 2
  const hh = innerH / 2
  const r = Math.min(innerR, hw, hh)

  // Wind hole clockwise (opposite of outer CCW)
  hole.moveTo(-hw + r, -hh)
  hole.quadraticCurveTo(-hw, -hh, -hw, -hh + r)
  hole.lineTo(-hw, hh - r)
  hole.quadraticCurveTo(-hw, hh, -hw + r, hh)
  hole.lineTo(hw - r, hh)
  hole.quadraticCurveTo(hw, hh, hw, hh - r)
  hole.lineTo(hw, -hh + r)
  hole.quadraticCurveTo(hw, -hh, hw - r, -hh)
  hole.lineTo(-hw + r, -hh)

  outer.holes.push(hole)
  return outer
}

/**
 * Build a bevelled SteelBook shell plate centered in X/Y, spanning Z in [0, depth],
 * and split triangles into 3 clean material groups:
 *   0: +Z outer/front cap (UVs normalized [0..1])
 *   1: -Z outer/back cap (UVs normalized [0..1], horizontally flipped so back text reads left-to-right)
 *   2: Bevelled edges & perimeter rim
 */
export function createSteelBookPlateGeometry({
  width = CASE_WIDTH,
  height = CASE_HEIGHT,
  depth = 0.024,
  cornerRadius = CORNER_RADIUS,
  bevel = CASE_BEVEL,
} = {}) {
  const innerDepth = Math.max(0.002, depth - bevel * 2)
  const shape = createRoundedRectShape(width - bevel * 2, height - bevel * 2, Math.max(0.01, cornerRadius - bevel))

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 16,
  })

  // Center along Z from [-depth/2, +depth/2]
  geom.translate(0, 0, -innerDepth / 2)

  // Convert to non-indexed so we can assign per-triangle groups & exact UVs cleanly
  const nonIndexed = geom.index ? geom.toNonIndexed() : geom
  if (geom.index) geom.dispose()

  nonIndexed.computeVertexNormals()
  const pos = nonIndexed.attributes.position
  const norm = nonIndexed.attributes.normal
  const uv = nonIndexed.attributes.uv
  const triCount = pos.count / 3

  const frontIndices = []
  const backIndices = []
  const edgeIndices = []

  const invW = 1 / width
  const invH = 1 / height

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3
    const i1 = i0 + 1
    const i2 = i0 + 2

    const avgNz = (norm.getZ(i0) + norm.getZ(i1) + norm.getZ(i2)) / 3

    if (avgNz > 0.94) {
      frontIndices.push(i0, i1, i2)
      for (let k = i0; k <= i2; k++) {
        const x = pos.getX(k)
        const y = pos.getY(k)
        uv.setXY(k, x * invW + 0.5, y * invH + 0.5)
      }
    } else if (avgNz < -0.94) {
      backIndices.push(i0, i1, i2)
      for (let k = i0; k <= i2; k++) {
        const x = pos.getX(k)
        const y = pos.getY(k)
        // Flip U so back artwork/typography reads properly when viewing -Z face
        uv.setXY(k, 1 - (x * invW + 0.5), y * invH + 0.5)
      }
    } else {
      edgeIndices.push(i0, i1, i2)
      for (let k = i0; k <= i2; k++) {
        const x = pos.getX(k)
        const y = pos.getY(k)
        const z = pos.getZ(k)
        uv.setXY(k, (x + y) * 0.5 + 0.5, z / depth + 0.5)
      }
    }
  }

  // Reorder attributes by group so addGroup spans contiguous ranges
  const ordered = new THREE.BufferGeometry()
  const totalVerts = pos.count
  const newPos = new Float32Array(totalVerts * 3)
  const newNorm = new Float32Array(totalVerts * 3)
  const newUv = new Float32Array(totalVerts * 2)

  let cursor = 0
  const copyList = (list) => {
    const start = cursor
    for (let idx = 0; idx < list.length; idx++) {
      const src = list[idx]
      newPos[cursor * 3] = pos.getX(src)
      newPos[cursor * 3 + 1] = pos.getY(src)
      newPos[cursor * 3 + 2] = pos.getZ(src)

      newNorm[cursor * 3] = norm.getX(src)
      newNorm[cursor * 3 + 1] = norm.getY(src)
      newNorm[cursor * 3 + 2] = norm.getZ(src)

      newUv[cursor * 2] = uv.getX(src)
      newUv[cursor * 2 + 1] = uv.getY(src)
      cursor++
    }
    return { start, count: list.length }
  }

  const gFront = copyList(frontIndices)
  const gBack = copyList(backIndices)
  const gEdge = copyList(edgeIndices)

  ordered.setAttribute('position', new THREE.BufferAttribute(newPos, 3))
  ordered.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3))
  ordered.setAttribute('uv', new THREE.BufferAttribute(newUv, 2))

  ordered.addGroup(gFront.start, gFront.count, 0)
  ordered.addGroup(gBack.start, gBack.count, 1)
  ordered.addGroup(gEdge.start, gEdge.count, 2)

  nonIndexed.dispose()
  return ordered
}

/**
 * Molded inner disc tray wall with a circular well and 4 ergonomic finger cutouts
 * (top-left, top-right, bottom-left, bottom-right) just like real SteelBook trays.
 */
export function createDiscTrayWallGeometry(depth = 0.042) {
  const trayW = CASE_WIDTH - RIM_WALL_WIDTH * 2 - 0.004
  const trayH = CASE_HEIGHT - RIM_WALL_WIDTH * 2 - 0.004
  const trayR = Math.max(0.015, CORNER_RADIUS - RIM_WALL_WIDTH * 0.7)

  const outer = createRoundedRectShape(trayW, trayH, trayR)

  // Circular disc well + 4 smooth outward finger lobes
  const wellRadius = DISC_OUTER_RADIUS + 0.022
  const lobeAngles = [
    Math.PI * 0.27,
    Math.PI * 0.73,
    Math.PI * 1.27,
    Math.PI * 1.73,
  ]
  const lobeHalfSpan = 0.23 // radians
  const lobeDepth = 0.068

  const hole = new THREE.Path()
  const segments = 160

  for (let i = 0; i <= segments; i++) {
    // Wind clockwise for hole
    const theta = -(i / segments) * Math.PI * 2
    const normTheta = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)

    let extra = 0
    for (const centerAngle of lobeAngles) {
      let diff = Math.abs(normTheta - centerAngle)
      if (diff > Math.PI) diff = Math.PI * 2 - diff
      if (diff < lobeHalfSpan) {
        // Smooth raised-cosine thumb notch
        const t = diff / lobeHalfSpan
        extra = Math.max(extra, lobeDepth * 0.5 * (1 + Math.cos(t * Math.PI)))
      }
    }

    const r = wellRadius + extra
    const x = Math.cos(theta) * r
    const y = Math.sin(theta) * r
    if (i === 0) hole.moveTo(x, y)
    else hole.lineTo(x, y)
  }

  outer.holes.push(hole)

  const geom = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 16,
  })
  geom.computeVertexNormals()
  return geom
}
