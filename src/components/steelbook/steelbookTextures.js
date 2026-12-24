import * as THREE from 'three'
import { CASE_WIDTH, CASE_HEIGHT, PALETTE } from './steelbookConstants'

function seededRandom(seed) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/**
 * Draw an image into a target rectangle using object-cover center cropping
 * so the source artwork is never stretched regardless of aspect ratio.
 */
function drawImageCover(ctx, img, dx, dy, dw, dh, verticalBias = 0.5, horizontalBias = 0.5) {
  const imgAspect = img.width / img.height
  const targetAspect = dw / dh

  let sx = 0
  let sy = 0
  let sw = img.width
  let sh = img.height

  if (imgAspect > targetAspect) {
    sw = img.height * targetAspect
    sx = (img.width - sw) * horizontalBias
  } else {
    sh = img.width / targetAspect
    sy = (img.height - sh) * verticalBias
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
}

/**
 * Fine directional brushed metal grain & subtle micro-wear imperfections.
 */
function applyBrushedMetalGrain(ctx, w, h, { intensity = 0.1, seed = 42, scratches = 45 } = {}) {
  const rand = seededRandom(seed)
  ctx.save()

  for (let y = 0; y < h; y += 2) {
    const v = Math.floor(185 + (rand() - 0.5) * 60)
    const alpha = intensity * (0.35 + rand() * 0.65)
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 8},${alpha})`
    ctx.fillRect(0, y, w, 1)
  }

  ctx.lineWidth = 0.75
  for (let i = 0; i < scratches; i++) {
    const x1 = rand() * w
    const y1 = rand() * h
    const len = 18 + rand() * 95
    const angle = (rand() - 0.5) * 0.42
    const alpha = 0.025 + rand() * 0.05
    ctx.strokeStyle = rand() > 0.35 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x1 + Math.cos(angle) * len, y1 + Math.sin(angle) * len)
    ctx.stroke()
  }

  ctx.restore()
}

function createScaledCanvas(logicalW, logicalH, scale = 1) {
  const s = Math.max(0.25, Math.min(scale, 1))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(64, Math.round(logicalW * s))
  canvas.height = Math.max(64, Math.round(logicalH * s))
  const ctx = canvas.getContext('2d')
  if (s !== 1) {
    ctx.scale(s, s)
  }
  return { canvas, ctx }
}

/**
 * Shared brushed-metal roughness & bump maps for machined steel surfaces.
 */
export function createMetalMaps({ scale = 1, anisotropy = 8 } = {}) {
  const size = 512
  const rand = seededRandom(1337)

  const { canvas: roughCanvas, ctx: rCtx } = createScaledCanvas(size, size, scale)
  rCtx.fillStyle = '#3d3d3d' // ~0.24 base roughness
  rCtx.fillRect(0, 0, size, size)

  for (let y = 0; y < size; y++) {
    const shade = Math.floor(46 + rand() * 38)
    rCtx.fillStyle = `rgb(${shade},${shade},${shade})`
    rCtx.fillRect(0, y, size, 1)
  }

  for (let i = 0; i < 16; i++) {
    const cx = rand() * size
    const cy = rand() * size
    const rad = 36 + rand() * 95
    const grad = rCtx.createRadialGradient(cx, cy, 4, cx, cy, rad)
    grad.addColorStop(0, 'rgba(105,105,105,0.09)')
    grad.addColorStop(1, 'rgba(105,105,105,0)')
    rCtx.fillStyle = grad
    rCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2)
  }

  rCtx.lineWidth = 0.85
  for (let i = 0; i < 85; i++) {
    const x1 = rand() * size
    const y1 = rand() * size
    const len = 14 + rand() * 75
    const angle = (rand() - 0.5) * 0.55
    rCtx.strokeStyle = 'rgba(155,155,155,0.18)'
    rCtx.beginPath()
    rCtx.moveTo(x1, y1)
    rCtx.lineTo(x1 + Math.cos(angle) * len, y1 + Math.sin(angle) * len)
    rCtx.stroke()
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas)
  roughnessMap.wrapS = THREE.RepeatWrapping
  roughnessMap.wrapT = THREE.RepeatWrapping
  roughnessMap.anisotropy = anisotropy

  const { canvas: bumpCanvas, ctx: bCtx } = createScaledCanvas(size, size, scale)
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y++) {
    const v = Math.floor(114 + rand() * 28)
    bCtx.fillStyle = `rgb(${v},${v},${v})`
    bCtx.fillRect(0, y, size, 1)
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.anisotropy = anisotropy

  return { roughnessMap, bumpMap }
}

/**
 * Printed SteelBook front cover texture — bright, color-accurate artwork with
 * subtle brushed steel border & restrained typography.
 */
export function createFrontCoverTexture(artworkImage, edition, { scale = 1, anisotropy = 8 } = {}) {
  const w = 1024
  const h = Math.round(1024 * (CASE_HEIGHT / CASE_WIDTH))
  const { canvas, ctx } = createScaledCanvas(w, h, scale)

  ctx.fillStyle = '#383d46'
  ctx.fillRect(0, 0, w, h)

  if (artworkImage) {
    drawImageCover(ctx, artworkImage, 0, 0, w, h, 0.44, edition.coverFocusX ?? 0.5)

    // Light edge grounding only, preserving full midtone/highlight brightness of the still
    const bottomGrad = ctx.createLinearGradient(0, h * 0.70, 0, h)
    bottomGrad.addColorStop(0, 'rgba(8,8,10,0)')
    bottomGrad.addColorStop(0.55, 'rgba(8,8,10,0.42)')
    bottomGrad.addColorStop(1, 'rgba(8,8,10,0.78)')
    ctx.fillStyle = bottomGrad
    ctx.fillRect(0, h * 0.70, w, h * 0.30)

    const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.16)
    topGrad.addColorStop(0, 'rgba(8,8,10,0.42)')
    topGrad.addColorStop(1, 'rgba(8,8,10,0)')
    ctx.fillStyle = topGrad
    ctx.fillRect(0, 0, w, h * 0.16)
  }

  applyBrushedMetalGrain(ctx, w, h, { intensity: 0.035, seed: 101, scratches: 28 })

  // Subtle bare metallic hairline border reveal around SteelBook outer perimeter
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)'
  ctx.lineWidth = 4
  ctx.strokeRect(16, 16, w - 32, h - 32)

  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = edition.accentColor || PALETTE.accent
  ctx.fillRect(52, 52, 34, 4)

  ctx.font = '600 18px "Space Mono", monospace'
  ctx.fillStyle = 'rgba(242, 240, 233, 0.88)'
  ctx.fillText(`${edition.creator}  //  EDITION ${edition.editionNumber}`, 52, 82)

  ctx.font = '800 84px "Barlow Condensed", "Plus Jakarta Sans", sans-serif'
  ctx.fillStyle = PALETTE.text
  ctx.fillText(edition.title.toUpperCase(), 50, h - 92)

  ctx.fillStyle = edition.accentColor || PALETTE.accent
  ctx.fillRect(52, h - 70, 48, 3)

  ctx.font = '500 20px "Space Mono", monospace'
  ctx.fillStyle = 'rgba(242, 240, 233, 0.82)'
  ctx.fillText(
    `${edition.subtitle.toUpperCase()}  •  ${edition.aspectRatio}  •  ${edition.software.toUpperCase()}`,
    114,
    h - 62
  )

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = anisotropy
  return tex
}

/**
 * Brushed steel spine texture with crisp hinge edge shading and vertical title.
 */
export function createSpineTexture(edition, { scale = 1, anisotropy = 8 } = {}) {
  const w = 256
  const h = 2048
  const { canvas, ctx } = createScaledCanvas(w, h, scale)

  // Brighter machined steel spine gradient with defined left/right hinge bevel shading
  const grad = ctx.createLinearGradient(0, 0, w, 0)
  grad.addColorStop(0, '#2a2e35')
  grad.addColorStop(0.14, '#565d68')
  grad.addColorStop(0.5, '#68707d')
  grad.addColorStop(0.86, '#565d68')
  grad.addColorStop(1, '#2a2e35')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  applyBrushedMetalGrain(ctx, w, h, { intensity: 0.12, seed: 202, scratches: 26 })

  // Subtle vertical separation lines near spine shoulders
  ctx.fillStyle = 'rgba(12, 14, 18, 0.45)'
  ctx.fillRect(8, 0, 4, h)
  ctx.fillRect(w - 12, 0, 4, h)

  ctx.fillStyle = edition.accentColor || PALETTE.accent
  ctx.fillRect(w * 0.28, 120, w * 0.44, 18)

  ctx.save()
  ctx.translate(w / 2, 240)
  ctx.rotate(Math.PI / 2)
  ctx.font = '700 32px "Space Mono", monospace'
  ctx.fillStyle = 'rgba(242, 240, 233, 0.92)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(edition.creator, 0, 0)
  ctx.restore()

  ctx.save()
  ctx.translate(w / 2, h * 0.5)
  ctx.rotate(Math.PI / 2)
  ctx.font = '800 92px "Barlow Condensed", "Plus Jakarta Sans", sans-serif'
  ctx.fillStyle = PALETTE.text
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(edition.spineLabel || edition.title.toUpperCase(), 0, 0)
  ctx.restore()

  ctx.save()
  ctx.translate(w / 2, h - 190)
  ctx.rotate(Math.PI / 2)
  ctx.font = '500 28px "Space Mono", monospace'
  ctx.fillStyle = 'rgba(242, 240, 233, 0.78)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`ED. ${edition.editionNumber}`, 0, 0)
  ctx.restore()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = anisotropy
  return tex
}

/**
 * Brushed gunmetal steel back cover texture with clear metallic value & crisp layout.
 */
export function createBackCoverTexture(artworkImage, edition, { scale = 1, anisotropy = 8 } = {}) {
  const w = 1024
  const h = Math.round(1024 * (CASE_HEIGHT / CASE_WIDTH))
  const { canvas, ctx } = createScaledCanvas(w, h, scale)

  const metalGrad = ctx.createLinearGradient(0, 0, w, h)
  metalGrad.addColorStop(0, '#3e444e')
  metalGrad.addColorStop(0.45, '#545b67')
  metalGrad.addColorStop(1, '#363b44')
  ctx.fillStyle = metalGrad
  ctx.fillRect(0, 0, w, h)

  if (artworkImage) {
    ctx.save()
    ctx.globalAlpha = 0.28
    drawImageCover(ctx, artworkImage, 96, 130, w - 192, h * 0.44, 0.45, edition.coverFocusX ?? 0.5)
    ctx.restore()

    ctx.fillStyle = 'rgba(24, 27, 34, 0.34)'
    ctx.fillRect(96, 130, w - 192, h * 0.44)

    ctx.strokeStyle = 'rgba(242, 240, 233, 0.28)'
    ctx.lineWidth = 2
    ctx.strokeRect(96, 130, w - 192, h * 0.44)
  }

  applyBrushedMetalGrain(ctx, w, h, { intensity: 0.1, seed: 303, scratches: 48 })

  ctx.strokeStyle = 'rgba(242, 240, 233, 0.22)'
  ctx.lineWidth = 3
  ctx.strokeRect(28, 28, w - 56, h - 56)

  ctx.font = '600 20px "Space Mono", monospace'
  ctx.fillStyle = 'rgba(242, 240, 233, 0.72)'
  ctx.fillText(`SEPH ARCHIVE  //  COLLECTION ${edition.editionNumber}`, 96, 98)

  ctx.fillStyle = edition.accentColor || PALETTE.accent
  ctx.fillRect(96, h * 0.62, 46, 4)

  ctx.font = '700 44px "Barlow Condensed", sans-serif'
  ctx.fillStyle = PALETTE.text
  ctx.fillText(edition.title.toUpperCase(), 96, h * 0.67)

  ctx.font = '400 24px "Plus Jakarta Sans", sans-serif'
  ctx.fillStyle = 'rgba(242, 240, 233, 0.85)'
  const words = (edition.backNotes || '').split(' ')
  let line = ''
  let yPos = h * 0.72
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > w - 192) {
      ctx.fillText(line, 96, yPos)
      line = word
      yPos += 34
    } else {
      line = test
    }
  }
  if (line) ctx.fillText(line, 96, yPos)

  ctx.strokeStyle = 'rgba(242, 240, 233, 0.24)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(96, h - 180)
  ctx.lineTo(w - 96, h - 180)
  ctx.stroke()

  ctx.font = '500 18px "Space Mono", monospace'
  ctx.fillStyle = 'rgba(242, 240, 233, 0.72)'
  ctx.fillText(`FORMAT: ${edition.aspectRatio} MASTER`, 96, h - 135)
  ctx.fillText(`POST: ${edition.software.toUpperCase()}`, 96, h - 103)
  ctx.fillText(`EDITION: ${edition.editionNumber} // STEELBOOK`, w - 395, h - 135)
  ctx.fillText(`${edition.year}  •  ${edition.creator}`, w - 395, h - 103)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = anisotropy
  return tex
}

/**
 * Clean brushed satin metallic interior lining for the inside of the front cover
 * (no decorative text, authentic machined metallic finish).
 */
export function createInnerCoverTexture({ scale = 1, anisotropy = 8 } = {}) {
  const w = 1024
  const h = Math.round(1024 * (CASE_HEIGHT / CASE_WIDTH))
  const { canvas, ctx } = createScaledCanvas(w, h, scale)

  const grad = ctx.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, '#2c313a')
  grad.addColorStop(0.5, '#39404b')
  grad.addColorStop(1, '#262b33')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  applyBrushedMetalGrain(ctx, w, h, { intensity: 0.085, seed: 404, scratches: 34 })

  // Subtle recessed inner stamping bevel line
  ctx.strokeStyle = 'rgba(242, 240, 233, 0.09)'
  ctx.lineWidth = 3
  ctx.strokeRect(42, 42, w - 84, h - 84)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = anisotropy
  return tex
}

/**
 * Upper printed Blu-ray disc label texture (1024x1024).
 * Supports independent disc artwork and 'upper-frame' recomposition so
 * central portraits stay completely clear of the center spindle hole.
 */
export function createDiscTopTexture(artworkImage, edition, { scale = 1, anisotropy = 8 } = {}) {
  const size = 1024
  const cx = size / 2
  const cy = size / 2
  const { canvas, ctx } = createScaledCanvas(size, size, scale)

  // Deep satin gunmetal disc base
  const baseGrad = ctx.createLinearGradient(0, 0, 0, size)
  baseGrad.addColorStop(0, '#1e222a')
  baseGrad.addColorStop(0.55, '#171920')
  baseGrad.addColorStop(1, '#111318')
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, size, size)

  if (artworkImage) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, size * 0.488, 0, Math.PI * 2)
    ctx.clip()

    if (edition.discLayout === 'upper-frame') {
      // Preserve exact source aspect ratio and position portrait strictly above the central hub
      const imgAspect = artworkImage.width / artworkImage.height
      const drawW = size
      const drawH = drawW / imgAspect
      const drawY = edition.discOffsetY ?? -28
      ctx.drawImage(artworkImage, 0, 0, artworkImage.width, artworkImage.height, 0, drawY, drawW, drawH)

      // Smooth horizon dissolve into the lower satin gunmetal disc hemisphere
      const horizonStart = Math.max(220, drawH * 0.52 + drawY * 0.5)
      const horizonEnd = Math.min(size, drawH + drawY + 24)
      const horizonFade = ctx.createLinearGradient(0, horizonStart, 0, horizonEnd)
      horizonFade.addColorStop(0, 'rgba(20, 22, 28, 0)')
      horizonFade.addColorStop(0.62, 'rgba(20, 22, 28, 0.72)')
      horizonFade.addColorStop(1, 'rgba(20, 22, 28, 1)')
      ctx.fillStyle = horizonFade
      ctx.fillRect(0, horizonStart, size, size - horizonStart)

      // Subtle radial edge grounding around outer perimeter
      const edgeFade = ctx.createRadialGradient(cx, cy, size * 0.28, cx, cy, size * 0.49)
      edgeFade.addColorStop(0, 'rgba(0,0,0,0)')
      edgeFade.addColorStop(0.84, 'rgba(8,8,10,0.12)')
      edgeFade.addColorStop(1, 'rgba(8,8,10,0.52)')
      ctx.fillStyle = edgeFade
      ctx.fillRect(0, 0, size, size)
    } else {
      drawImageCover(ctx, artworkImage, 0, 0, size, size, 0.42)
      const radGrad = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.49)
      radGrad.addColorStop(0, 'rgba(0,0,0,0.08)')
      radGrad.addColorStop(0.78, 'rgba(0,0,0,0)')
      radGrad.addColorStop(1, 'rgba(8,8,10,0.42)')
      ctx.fillStyle = radGrad
      ctx.fillRect(0, 0, size, size)
    }

    ctx.restore()
  }

  // Thin outer metallic mirror rim
  ctx.strokeStyle = 'rgba(218, 224, 234, 0.58)'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.485, 0, Math.PI * 2)
  ctx.stroke()

  // Crisp inner collar around the silver mirror ring
  ctx.strokeStyle = 'rgba(242, 240, 233, 0.48)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.156, 0, Math.PI * 2)
  ctx.stroke()

  // Architectural hairline + restrained red collector's mark in lower hemisphere
  ctx.strokeStyle = 'rgba(242, 240, 233, 0.16)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(cx - 170, size * 0.725)
  ctx.lineTo(cx + 170, size * 0.725)
  ctx.stroke()

  ctx.fillStyle = edition.accentColor || PALETTE.accent
  ctx.fillRect(cx - 24, size * 0.752, 48, 3.5)

  ctx.font = '800 42px "Barlow Condensed", "Plus Jakarta Sans", sans-serif'
  ctx.fillStyle = 'rgba(242, 240, 233, 0.94)'
  ctx.textAlign = 'center'
  ctx.fillText(edition.title.toUpperCase(), cx, size * 0.822)

  ctx.font = '500 15px "Space Mono", monospace'
  ctx.fillStyle = 'rgba(242, 240, 233, 0.72)'
  ctx.fillText(
    `${edition.creator}  •  ED.${edition.editionNumber}  •  ${edition.aspectRatio}`,
    cx,
    size * 0.862
  )

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = anisotropy
  return tex
}

/**
 * Subtle matte-to-satin polymer grain roughness map for the molded inner tray.
 */
export function createTrayPolymerMaps({ scale = 1, anisotropy = 4 } = {}) {
  const size = 256
  const rand = seededRandom(707)
  const { canvas, ctx } = createScaledCanvas(size, size, scale)

  ctx.fillStyle = '#525252' // ~0.32 base roughness
  ctx.fillRect(0, 0, size, size)

  // Fine injection-molded polymer micro-stipple
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size
    const y = rand() * size
    const v = Math.floor(62 + rand() * 48)
    ctx.fillStyle = `rgba(${v},${v},${v},0.45)`
    ctx.fillRect(x, y, 1.5, 1.5)
  }

  const roughnessMap = new THREE.CanvasTexture(canvas)
  roughnessMap.wrapS = THREE.RepeatWrapping
  roughnessMap.wrapT = THREE.RepeatWrapping
  roughnessMap.repeat.set(3, 3)
  roughnessMap.anisotropy = anisotropy
  return { roughnessMap }
}

/**
 * Soft contact-shadow / ambient-occlusion radial map for the recessed disc well floor.
 */
export function createTrayWellAOTexture({ scale = 1, anisotropy = 4 } = {}) {
  const size = 512
  const cx = size / 2
  const cy = size / 2
  const { canvas, ctx } = createScaledCanvas(size, size, scale)

  ctx.clearRect(0, 0, size, size)

  // Soft perimeter contact shadow under the molded well wall lip
  const outerAO = ctx.createRadialGradient(cx, cy, size * 0.36, cx, cy, size * 0.495)
  outerAO.addColorStop(0, 'rgba(0,0,0,0)')
  outerAO.addColorStop(0.7, 'rgba(0,0,0,0.32)')
  outerAO.addColorStop(1, 'rgba(0,0,0,0.68)')
  ctx.fillStyle = outerAO
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.495, 0, Math.PI * 2)
  ctx.fill()

  // Soft contact shadow around the central spindle hub base
  const hubAO = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.16)
  hubAO.addColorStop(0, 'rgba(0,0,0,0.62)')
  hubAO.addColorStop(0.5, 'rgba(0,0,0,0.24)')
  hubAO.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = hubAO
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.16, 0, Math.PI * 2)
  ctx.fill()

  const tex = new THREE.CanvasTexture(canvas)
  tex.anisotropy = anisotropy
  return tex
}

/**
 * Optical underside micro-track roughness texture (predominantly mirror-smooth silver).
 */
export function createDiscUndersideMaps({ scale = 1, anisotropy = 8 } = {}) {
  const size = 512
  const cx = size / 2
  const cy = size / 2

  const { canvas, ctx } = createScaledCanvas(size, size, scale)

  ctx.fillStyle = '#181818' // ~0.09 mirror-smooth roughness
  ctx.fillRect(0, 0, size, size)

  // Very subtle concentric optical data tracks
  for (let r = 82; r < 248; r += 2) {
    const v = 20 + ((r * 11) % 12)
    ctx.strokeStyle = `rgb(${v},${v},${v})`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  // Smooth inner silver mirror band
  ctx.strokeStyle = '#101010'
  ctx.lineWidth = 18
  ctx.beginPath()
  ctx.arc(cx, cy, 78, 0, Math.PI * 2)
  ctx.stroke()

  const roughnessMap = new THREE.CanvasTexture(canvas)
  roughnessMap.anisotropy = anisotropy
  return { roughnessMap }
}
