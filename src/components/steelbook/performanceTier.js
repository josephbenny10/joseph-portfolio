/**
 * Adaptive GPU / hardware quality profiles for desktop, tablet, and mobile devices.
 * Preserves full visual quality on capable hardware while scaling DPR, shadows,
 * environment cubemap resolution, and texture sizes on weaker devices.
 */
export const QUALITY_PRESETS = {
  high: {
    tier: 'high',
    maxDpr: 2,
    textureScale: 1,
    anisotropy: 8,
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    envResolution: 256,
    contactShadows: true,
    contactShadowResolution: 512,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.5,
    textureScale: 0.75,
    anisotropy: 4,
    antialias: true,
    shadows: true,
    shadowMapSize: 512,
    envResolution: 128,
    contactShadows: true,
    contactShadowResolution: 256,
  },
  low: {
    tier: 'low',
    maxDpr: 1.25,
    textureScale: 0.5,
    anisotropy: 2,
    antialias: false,
    shadows: false,
    shadowMapSize: 512,
    envResolution: 64,
    contactShadows: false,
    contactShadowResolution: 128,
  },
}

/**
 * Detect initial rendering tier from coarse pointer, CPU cores, and device memory.
 */
export function detectInitialQualityTier() {
  if (typeof window === 'undefined') return 'high'

  const cores = navigator.hardwareConcurrency || 4
  const memory = navigator.deviceMemory || 4
  const isCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false

  if (cores <= 2 || memory <= 2) {
    return 'low'
  }
  if (isCoarse || cores <= 4 || memory <= 4) {
    return 'medium'
  }
  return 'high'
}

/**
 * Probe WebGL availability safely before mounting the R3F Canvas.
 */
export function isWebGLAvailable() {
  if (typeof window === 'undefined') return true
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl'))
    )
  } catch {
    return false
  }
}
