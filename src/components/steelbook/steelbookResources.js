import * as THREE from 'three'
import {
  CASE_WIDTH,
  CASE_HEIGHT,
  CASE_DEPTH,
  CORNER_RADIUS,
  CASE_BEVEL,
  BACK_PLATE_THICKNESS,
  BACK_RIM_HEIGHT,
  FRONT_PLATE_THICKNESS,
  FRONT_RIM_HEIGHT,
  RIM_WALL_WIDTH,
  SPINE_THICKNESS,
  SPINE_HEIGHT,
  DISC_OUTER_RADIUS,
  DISC_INNER_HOLE_RADIUS,
  DISC_CLEAR_HUB_OUTER_RADIUS,
  DISC_MIRROR_RING_OUTER_RADIUS,
  DISC_ART_INNER_RADIUS,
  DISC_ART_OUTER_RADIUS,
  DISC_THICKNESS,
  PALETTE,
} from './steelbookConstants'
import {
  createRoundedRectShape,
  createRoundedFrameShape,
  createSteelBookPlateGeometry,
  createDiscTrayWallGeometry,
} from './steelbookGeometry'
import {
  createMetalMaps,
  createInnerCoverTexture,
  createDiscUndersideMaps,
  createTrayPolymerMaps,
  createTrayWellAOTexture,
} from './steelbookTextures'

function createPolarDiscRingGeometry(innerR, outerR, segments = 96, flipZ = false) {
  const geom = new THREE.RingGeometry(innerR, outerR, segments, 1)
  if (flipZ) geom.rotateY(Math.PI)
  const pos = geom.attributes.position
  const uv = geom.attributes.uv
  const invDiameter = 1 / (DISC_OUTER_RADIUS * 2)

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    uv.setXY(i, x * invDiameter + 0.5, y * invDiameter + 0.5)
  }
  geom.computeVertexNormals()
  return geom
}

function createHollowRingExtrude(innerR, outerR, thickness, bevel = 0.001) {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false)

  const hole = new THREE.Path()
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true)
  shape.holes.push(hole)

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, thickness - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 96,
  })
  geom.translate(0, 0, -(thickness - bevel * 2) / 2)
  geom.computeVertexNormals()
  return geom
}

function createUndersideDiffractionMaterial(roughnessMap) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c2c8d2'),
    metalness: 0.95,
    roughness: 0.16,
    roughnessMap: roughnessMap || null,
    clearcoat: 0.42,
    clearcoatRoughness: 0.14,
    iridescence: 0.36,
    iridescenceIOR: 1.42,
    iridescenceThicknessRange: [230, 440],
    envMapIntensity: 0.86,
  })

  mat.customProgramCacheKey = () => 'bluray-silver-diffraction-v3'
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vDiscLocalPos;
        varying vec3 vDiscTangentView;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vDiscLocalPos = position;
        vec2 radXY = position.xy;
        float radLen = max(length(radXY), 0.0001);
        vec3 localTangent = vec3(-radXY.y / radLen, radXY.x / radLen, 0.0);
        vDiscTangentView = normalize(normalMatrix * localTangent);`
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vDiscLocalPos;
        varying vec3 vDiscTangentView;

        vec3 discSpectrum(float t) {
          vec3 a = vec3(0.54, 0.54, 0.55);
          vec3 b = vec3(0.28, 0.27, 0.31);
          vec3 c = vec3(1.0, 1.0, 1.0);
          vec3 d = vec3(0.05, 0.35, 0.68);
          return a + b * cos(6.28318 * (c * t + d));
        }`
      )
      .replace(
        '#include <opaque_fragment>',
        `
        float rNorm = clamp((length(vDiscLocalPos.xy) - 0.18) / 0.40, 0.0, 1.0);
        vec3 T = normalize(vDiscTangentView);
        vec3 V = normalize(geometryViewDir);
        vec3 L = normalize(vec3(0.55, 0.62, 0.56));
        vec3 H = normalize(V + L);

        float diffCoord = dot(T, H);
        float lobe = pow(1.0 - min(abs(dot(T, V)), 1.0), 5.0);
        float phase = diffCoord * 1.85 + rNorm * 0.35;
        vec3 rainbow = discSpectrum(phase);

        float trackMask = smoothstep(0.04, 0.16, rNorm) * (1.0 - smoothstep(0.92, 1.0, rNorm));
        float fresnel = pow(1.0 - clamp(dot(geometryNormal, V), 0.0, 1.0), 1.4);

        float luma = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        float headroom = 1.0 - smoothstep(0.45, 0.92, luma);

        outgoingLight += rainbow * lobe * trackMask * headroom * (0.12 + 0.15 * fresnel);

        float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        if (peak > 0.78) {
          float compressed = 0.78 + (peak - 0.78) / (1.0 + 1.8 * (peak - 0.78));
          outgoingLight *= compressed / peak;
        }

        #include <opaque_fragment>`
      )
  }
  return mat
}

/**
 * Create a single shared pool of geometries, procedural maps, and materials
 * reused across every SteelBook edition in the collection.
 */
export function createSharedSteelBookResources({ scale = 1, anisotropy = 8 } = {}) {
  const texOpts = { scale, anisotropy }
  const metalMaps = createMetalMaps(texOpts)
  const innerCoverTex = createInnerCoverTexture(texOpts)
  const discUnderside = createDiscUndersideMaps(texOpts)
  const trayPolymer = createTrayPolymerMaps({ scale, anisotropy: Math.min(anisotropy, 4) })
  const trayWellAO = createTrayWellAOTexture({ scale, anisotropy: Math.min(anisotropy, 4) })

  const trayW = CASE_WIDTH - RIM_WALL_WIDTH * 2 - 0.008
  const trayH = CASE_HEIGHT - RIM_WALL_WIDTH * 2 - 0.008
  const trayR = Math.max(0.015, CORNER_RADIUS - RIM_WALL_WIDTH * 0.7)

  const geometries = {
    // Case shell
    backPlate: createSteelBookPlateGeometry({
      width: CASE_WIDTH,
      height: CASE_HEIGHT,
      depth: BACK_PLATE_THICKNESS,
      cornerRadius: CORNER_RADIUS,
      bevel: CASE_BEVEL,
    }),
    frontPlate: createSteelBookPlateGeometry({
      width: CASE_WIDTH,
      height: CASE_HEIGHT,
      depth: FRONT_PLATE_THICKNESS,
      cornerRadius: CORNER_RADIUS,
      bevel: CASE_BEVEL,
    }),
    backRim: (() => {
      const shape = createRoundedFrameShape(
        CASE_WIDTH - 0.006,
        CASE_HEIGHT - 0.006,
        CORNER_RADIUS - 0.003,
        RIM_WALL_WIDTH
      )
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: BACK_RIM_HEIGHT - 0.003,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 3,
        curveSegments: 16,
      })
      g.computeVertexNormals()
      return g
    })(),
    frontRim: (() => {
      const shape = createRoundedFrameShape(
        CASE_WIDTH - 0.006,
        CASE_HEIGHT - 0.006,
        CORNER_RADIUS - 0.003,
        RIM_WALL_WIDTH
      )
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: FRONT_RIM_HEIGHT - 0.005,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 3,
        curveSegments: 16,
      })
      g.computeVertexNormals()
      return g
    })(),
    frontInnerStep: (() => {
      const shape = createRoundedFrameShape(
        CASE_WIDTH - RIM_WALL_WIDTH * 2 - 0.004,
        CASE_HEIGHT - RIM_WALL_WIDTH * 2 - 0.004,
        Math.max(0.015, CORNER_RADIUS - RIM_WALL_WIDTH * 0.7),
        0.016
      )
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: 0.008,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.002,
        bevelSegments: 2,
        curveSegments: 14,
      })
      g.computeVertexNormals()
      return g
    })(),
    spineBox: new THREE.BoxGeometry(SPINE_THICKNESS, SPINE_HEIGHT, CASE_DEPTH - 0.008),
    spineInnerLiner: new THREE.BoxGeometry(0.003, SPINE_HEIGHT - 0.024, CASE_DEPTH - 0.026),
    spineCrease: new THREE.BoxGeometry(SPINE_THICKNESS * 0.65, SPINE_HEIGHT - 0.01, 0.004),
    spineCap: new THREE.BoxGeometry(SPINE_THICKNESS * 0.92, 0.008, CASE_DEPTH * 0.92),
    frontLatchTab: new THREE.BoxGeometry(0.016, 0.095, 0.018),

    // Tray
    trayFloor: (() => {
      const shape = createRoundedRectShape(trayW, trayH, trayR)
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: 0.01,
        bevelEnabled: false,
        curveSegments: 14,
      })
      g.computeVertexNormals()
      return g
    })(),
    trayWall: createDiscTrayWallGeometry(0.044),
    traySeamShadow: (() => {
      const shape = createRoundedFrameShape(trayW + 0.006, trayH + 0.006, trayR + 0.002, 0.012)
      return new THREE.ExtrudeGeometry(shape, {
        depth: 0.004,
        bevelEnabled: false,
        curveSegments: 14,
      })
    })(),
    trayWellAOPlane: new THREE.CircleGeometry(DISC_OUTER_RADIUS + 0.03, 64),
    trayCollar: new THREE.TorusGeometry(DISC_OUTER_RADIUS + 0.023, 0.0055, 10, 96),
    traySeatRing: new THREE.RingGeometry(DISC_INNER_HOLE_RADIUS + 0.008, 0.182, 48),
    trayOuterRing: new THREE.RingGeometry(0.355, 0.372, 64),
    trayCornerRib: new THREE.BoxGeometry(0.24, 0.014, 0.012),
    trayLatchTab: new THREE.BoxGeometry(0.024, 0.11, 0.016),
    trayHubBase: (() => {
      const g = new THREE.CylinderGeometry(
        DISC_INNER_HOLE_RADIUS - 0.004,
        DISC_INNER_HOLE_RADIUS - 0.001,
        0.028,
        36
      )
      g.rotateX(Math.PI / 2)
      return g
    })(),
    trayCenterCap: (() => {
      const g = new THREE.CylinderGeometry(0.032, 0.038, 0.022, 24)
      g.rotateX(Math.PI / 2)
      return g
    })(),
    trayChamferRing: new THREE.TorusGeometry(0.041, 0.0025, 8, 32),
    trayProng: new THREE.BoxGeometry(0.021, 0.011, 0.022),

    // Disc
    discClearHub: createHollowRingExtrude(
      DISC_INNER_HOLE_RADIUS + 0.001,
      DISC_CLEAR_HUB_OUTER_RADIUS,
      DISC_THICKNESS,
      0.001
    ),
    discOuterRim: createHollowRingExtrude(
      DISC_ART_OUTER_RADIUS,
      DISC_OUTER_RADIUS,
      DISC_THICKNESS,
      0.0012
    ),
    discMirrorTop: createPolarDiscRingGeometry(
      DISC_CLEAR_HUB_OUTER_RADIUS,
      DISC_MIRROR_RING_OUTER_RADIUS,
      96,
      false
    ),
    discMirrorBottom: createPolarDiscRingGeometry(
      DISC_CLEAR_HUB_OUTER_RADIUS,
      DISC_MIRROR_RING_OUTER_RADIUS,
      96,
      true
    ),
    discTopArt: createPolarDiscRingGeometry(
      DISC_ART_INNER_RADIUS,
      DISC_ART_OUTER_RADIUS,
      96,
      false
    ),
    discUnderside: createPolarDiscRingGeometry(
      DISC_MIRROR_RING_OUTER_RADIUS - 0.002,
      DISC_ART_OUTER_RADIUS + 0.002,
      96,
      true
    ),
    discStackingRing: new THREE.TorusGeometry(0.115, 0.0026, 10, 64),
  }

  const materials = {
    steelEdge: new THREE.MeshPhysicalMaterial({
      color: PALETTE.steelBright,
      metalness: 0.92,
      roughness: 0.22,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.0018,
      clearcoat: 0.45,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.5,
    }),
    innerSteelTrim: new THREE.MeshPhysicalMaterial({
      color: '#5f6672',
      metalness: 0.88,
      roughness: 0.28,
      roughnessMap: metalMaps.roughnessMap,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.3,
    }),
    frontInner: new THREE.MeshPhysicalMaterial({
      map: innerCoverTex,
      metalness: 0.68,
      roughness: 0.36,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.0012,
      clearcoat: 0.26,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.15,
    }),
    backInner: new THREE.MeshStandardMaterial({
      color: PALETTE.steelDark,
      metalness: 0.65,
      roughness: 0.38,
    }),
    spineInnerLiner: new THREE.MeshPhysicalMaterial({
      color: '#1b1e25',
      roughness: 0.42,
      metalness: 0.12,
      clearcoat: 0.25,
    }),
    spineCrease: new THREE.MeshStandardMaterial({
      color: '#181b21',
      metalness: 0.85,
      roughness: 0.35,
    }),
    spineCap: new THREE.MeshPhysicalMaterial({
      color: PALETTE.steelBright,
      metalness: 0.92,
      roughness: 0.22,
      envMapIntensity: 1.4,
    }),
    frontLatch: new THREE.MeshPhysicalMaterial({
      color: '#262a33',
      roughness: 0.32,
      metalness: 0.2,
      clearcoat: 0.4,
    }),

    // Tray materials
    trayFloor: new THREE.MeshPhysicalMaterial({
      color: '#16181e',
      roughness: 0.48,
      roughnessMap: trayPolymer.roughnessMap,
      metalness: 0.08,
      clearcoat: 0.14,
      clearcoatRoughness: 0.35,
      envMapIntensity: 0.8,
    }),
    trayWellAO: new THREE.MeshBasicMaterial({
      map: trayWellAO,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
    traySatin: new THREE.MeshPhysicalMaterial({
      color: '#20242c',
      roughness: 0.28,
      roughnessMap: trayPolymer.roughnessMap,
      metalness: 0.14,
      clearcoat: 0.48,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.05,
    }),
    traySeam: new THREE.MeshStandardMaterial({
      color: '#0c0d11',
      roughness: 0.75,
      metalness: 0.05,
    }),
    trayCollar: new THREE.MeshPhysicalMaterial({
      color: '#2a2f39',
      roughness: 0.22,
      roughnessMap: trayPolymer.roughnessMap,
      metalness: 0.14,
      clearcoat: 0.6,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.05,
    }),
    trayLedge: new THREE.MeshPhysicalMaterial({
      color: '#252932',
      roughness: 0.28,
      roughnessMap: trayPolymer.roughnessMap,
      metalness: 0.18,
      clearcoat: 0.42,
    }),
    trayOuterRing: new THREE.MeshPhysicalMaterial({
      color: '#21252e',
      roughness: 0.34,
      metalness: 0.1,
    }),
    trayRib: new THREE.MeshPhysicalMaterial({
      color: '#282d37',
      roughness: 0.28,
      roughnessMap: trayPolymer.roughnessMap,
      metalness: 0.14,
      clearcoat: 0.48,
      clearcoatRoughness: 0.2,
    }),
    trayLatch: new THREE.MeshPhysicalMaterial({
      color: '#2c313b',
      roughness: 0.24,
      roughnessMap: trayPolymer.roughnessMap,
      metalness: 0.14,
      clearcoat: 0.48,
    }),
    trayHubBase: new THREE.MeshPhysicalMaterial({
      color: '#282c36',
      roughness: 0.26,
      metalness: 0.22,
      clearcoat: 0.45,
    }),
    trayCenterCap: new THREE.MeshPhysicalMaterial({
      color: '#191c22',
      roughness: 0.34,
      metalness: 0.16,
      clearcoat: 0.32,
    }),
    trayChamfer: new THREE.MeshStandardMaterial({
      color: '#676f7d',
      metalness: 0.78,
      roughness: 0.24,
    }),
    trayProng: new THREE.MeshPhysicalMaterial({
      color: '#383d48',
      roughness: 0.24,
      metalness: 0.34,
      clearcoat: 0.4,
    }),

    // Disc shared materials
    discClearHub: new THREE.MeshPhysicalMaterial({
      color: '#eef3fa',
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0.04,
      ior: 1.58,
      clearcoat: 0.9,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.1,
      depthWrite: false,
    }),
    discStackingRing: new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      clearcoat: 0.8,
      depthWrite: false,
    }),
    discOuterRim: new THREE.MeshPhysicalMaterial({
      color: '#c2c8d2',
      metalness: 0.9,
      roughness: 0.16,
      clearcoat: 0.5,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.95,
    }),
    discMirror: new THREE.MeshPhysicalMaterial({
      color: '#c5cbd6',
      metalness: 0.94,
      roughness: 0.15,
      clearcoat: 0.45,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.9,
    }),
    discUnderside: createUndersideDiffractionMaterial(discUnderside.roughnessMap),
  }

  const textures = {
    roughnessMap: metalMaps.roughnessMap,
    bumpMap: metalMaps.bumpMap,
    innerCoverTex,
    discUndersideRoughness: discUnderside.roughnessMap,
    trayRoughnessMap: trayPolymer.roughnessMap,
    trayWellAO,
  }

  const dispose = () => {
    Object.values(geometries).forEach((g) => g.dispose())
    Object.values(materials).forEach((m) => m.dispose())
    Object.values(textures).forEach((t) => t.dispose())
  }

  return {
    geometries,
    materials,
    textures,
    texOpts,
    trayDimensions: { trayW, trayH },
    dispose,
  }
}
