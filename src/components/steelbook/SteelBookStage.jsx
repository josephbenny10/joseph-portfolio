import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import gsap from 'gsap'
import StudioEnvironment from './StudioEnvironment'
import SteelBookCase from './SteelBookCase'
import { createSharedSteelBookResources } from './steelbookResources'
import {
  QUALITY_PRESETS,
  detectInitialQualityTier,
  isWebGLAvailable,
} from './performanceTier'
import {
  CASE_WIDTH,
  CASE_HEIGHT,
  CASE_DEPTH,
  DISC_OUTER_RADIUS,
  DISC_INSPECT_POSITION,
  PALETTE,
} from './steelbookConstants'

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'WebGL rendering error' }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ? (
        this.props.fallback(this.state.message)
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#080808] px-6 text-center text-[#F2F0E9]">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#B91C1C]">
            3D Viewport Unavailable
          </p>
          <p className="mt-2 max-w-md text-sm text-[#F2F0E9]/70">{this.state.message}</p>
        </div>
      )
    }
    return this.props.children
  }
}

function getResponsiveMargins(size, overrideMargins = null) {
  const h = Math.max(size.height, 1)
  const w = Math.max(size.width, 1)
  const isCompactHeight = h < 520
  const isNarrow = w < 480
  const isUltraNarrow = w < 380
  const defaults = {
    topPx: isCompactHeight ? 54 : 76,
    bottomPx: isCompactHeight ? 98 : isUltraNarrow ? 156 : isNarrow ? 128 : 136,
    sidePx: isNarrow ? 26 : 64,
  }
  if (!overrideMargins) return defaults
  return {
    topPx: overrideMargins.topPx ?? defaults.topPx,
    bottomPx: overrideMargins.bottomPx ?? defaults.bottomPx,
    sidePx: overrideMargins.sidePx ?? defaults.sidePx,
  }
}

function computeFittedDistance(objWidth, objHeight, fovDeg, aspect, safeWidthRatio, safeHeightRatio) {
  const vFovRad = (fovDeg * Math.PI) / 180
  const halfTanV = Math.tan(vFovRad / 2)
  const halfTanH = halfTanV * Math.max(aspect, 0.35)

  const distV = objHeight / (2 * halfTanV * safeHeightRatio)
  const distH = objWidth / (2 * halfTanH * safeWidthRatio)
  return Math.max(distV, distH)
}

function computeSafeRatios(size, overrideMargins = null) {
  const h = Math.max(size.height, 1)
  const w = Math.max(size.width, 1)
  const { topPx, bottomPx, sidePx } = getResponsiveMargins(size, overrideMargins)
  return {
    safeHeightRatio: Math.max(0.36, (h - topPx - bottomPx) / h),
    safeWidthRatio: Math.max(0.52, (w - sidePx) / w),
  }
}

function computeVerticalClearOffset(dist, fovDeg, size, overrideMargins = null) {
  const h = Math.max(size.height, 1)
  const { topPx, bottomPx } = getResponsiveMargins(size, overrideMargins)
  const vFovRad = (fovDeg * Math.PI) / 180
  const visH = 2 * dist * Math.tan(vFovRad / 2)
  return -((bottomPx - topPx) / (2 * h)) * visH
}

function computeCollectionPose(size, fovDeg, collectionMargins = null) {
  const aspect = size.width / Math.max(size.height, 1)
  const { safeHeightRatio, safeWidthRatio } = computeSafeRatios(size, collectionMargins)
  const collectionWidth = aspect < 0.85 ? 1.88 : aspect < 1.15 ? 2.85 : 3.55
  const dist = computeFittedDistance(
    collectionWidth,
    CASE_HEIGHT + 0.18,
    fovDeg,
    aspect,
    safeWidthRatio,
    safeHeightRatio
  )
  const clearOffsetY = computeVerticalClearOffset(dist, fovDeg, size, collectionMargins)
  return {
    pos: [0, 0.12 + clearOffsetY, dist],
    target: [0, clearOffsetY, -0.45],
  }
}

function wrapIndex(value, count) {
  return ((value % count) + count) % count
}

function nearestCongruent(current, targetMod, count) {
  let diff = ((targetMod - current) % count + count) % count
  if (diff > count / 2) diff -= count
  return current + diff
}

/**
 * Coordinates seamless circular 3D curved collection path, kinetic spine rotation,
 * velocity-driven camera dolly, dynamic projected-bounds inspection framing,
 * and adaptive live FPS monitoring.
 */
function SceneOrchestrator({
  editions,
  activeIndex,
  onActiveIndexChange,
  viewMode,
  playbackPhase,
  launchMode = 'disc',
  sideCasesRotateOnly = false,
  onLaunchComplete,
  onReturnComplete,
  blackoutRef,
  discScreenPosRef,
  onSelectEdition,
  isOpen,
  isDiscRemoved,
  isDiscExtractedReady,
  onToggleOpen,
  onToggleDisc,
  onPlayDisc,
  onDiscHoverChange,
  resetToken,
  reducedMotion,
  collectionMotionRef,
  pointerOffsetRef,
  qualityConfig,
  initialTextureScale,
  initialAnisotropy,
  onDowngradeQuality,
  heroCollectionLayout = false,
  transparentBackground = false,
}) {
  const { camera, gl, size } = useThree()
  const controlsRef = useRef()
  const activeTweenRef = useRef(null)
  const isolateTweenRef = useRef(null)
  const entranceTweenRef = useRef(null)
  const playbackTimelineRef = useRef(null)
  const savedInspectPoseRef = useRef(null)
  const [isDraggingDisc, setIsDraggingDisc] = useState(false)

  const discLaunchRef = useRef({
    active: false,
    orientBlend: 0,
    approach: 0,
    spinZ: 0,
  })

  const mathScratch = useRef({
    camRight: new THREE.Vector3(),
    camUp: new THREE.Vector3(),
    camFwd: new THREE.Vector3(),
    rayDir: new THREE.Vector3(),
  })

  const perfMonitorRef = useRef({
    frames: 0,
    accumTime: 0,
    cooldown: 2.0,
  })

  // Apply adaptive DPR cap smoothly whenever qualityConfig updates
  useEffect(() => {
    const nextDpr = Math.min(window.devicePixelRatio || 1, qualityConfig.maxDpr)
    gl.setPixelRatio(nextDpr)
  }, [gl, qualityConfig.maxDpr])

  const sharedResources = useMemo(
    () =>
      createSharedSteelBookResources({
        scale: initialTextureScale,
        anisotropy: initialAnisotropy,
      }),
    [initialTextureScale, initialAnisotropy]
  )
  useEffect(() => {
    return () => sharedResources.dispose()
  }, [sharedResources])

  const itemRefs = useRef([])
  const animState = useRef({
    isolate: viewMode === 'inspect' ? 1 : 0,
    entrance: reducedMotion ? 1 : 0,
  })

  useEffect(() => {
    if (entranceTweenRef.current) entranceTweenRef.current.kill()
    if (reducedMotion) {
      animState.current.entrance = 1
      return
    }
    entranceTweenRef.current = gsap.to(animState.current, {
      entrance: 1,
      duration: 1.05,
      ease: 'power3.out',
    })
    return () => {
      if (entranceTweenRef.current) entranceTweenRef.current.kill()
    }
  }, [reducedMotion])

  useEffect(() => {
    if (isolateTweenRef.current) {
      isolateTweenRef.current.kill()
      isolateTweenRef.current = null
    }

    const targetIsolate = viewMode === 'entering' || viewMode === 'inspect' ? 1 : 0

    if (reducedMotion) {
      animState.current.isolate = targetIsolate
      collectionMotionRef.current.scrollPos = activeIndex
      collectionMotionRef.current.snapTarget = activeIndex
      collectionMotionRef.current.velocity = 0
      collectionMotionRef.current.browseIntensity = 0
      return
    }

    isolateTweenRef.current = gsap.to(animState.current, {
      isolate: targetIsolate,
      duration: 0.88,
      ease: 'power3.inOut',
    })

    return () => {
      if (isolateTweenRef.current) isolateTweenRef.current.kill()
    }
  }, [viewMode, activeIndex, reducedMotion, collectionMotionRef])

  const getInspectionPose = useCallback(() => {
    const aspect = size.width / Math.max(size.height, 1)
    const fov = camera.fov || 34
    const { safeHeightRatio, safeWidthRatio } = computeSafeRatios(size)

    if (isDiscRemoved) {
      const discDiameter = DISC_OUTER_RADIUS * 2
      const dist = computeFittedDistance(
        discDiameter,
        discDiameter,
        fov,
        aspect,
        safeWidthRatio,
        safeHeightRatio * 0.92
      )
      const clearY = computeVerticalClearOffset(dist, fov, size)
      return {
        pos: [
          DISC_INSPECT_POSITION[0] + dist * 0.05,
          DISC_INSPECT_POSITION[1] + clearY + dist * 0.03,
          DISC_INSPECT_POSITION[2] + dist,
        ],
        target: [
          DISC_INSPECT_POSITION[0],
          DISC_INSPECT_POSITION[1] + clearY,
          DISC_INSPECT_POSITION[2],
        ],
        minDist: Math.max(1.85, dist * 0.78),
        maxDist: dist * 2.2,
      }
    }

    if (isOpen) {
      const openWidth = CASE_WIDTH * 2 + CASE_DEPTH + 0.24
      const dist =
        computeFittedDistance(
          openWidth,
          CASE_HEIGHT + 0.12,
          fov,
          aspect,
          safeWidthRatio,
          safeHeightRatio
        ) +
        CASE_WIDTH * 0.45
      const clearY = computeVerticalClearOffset(dist, fov, size)
      return {
        pos: [0, 0.04 + clearY, dist],
        target: [0, clearY, 0],
        minDist: Math.max(2.6, dist * 0.88),
        maxDist: dist * 2.1,
      }
    }

    const closedBoundingWidth = CASE_WIDTH + 0.25
    const dist =
      computeFittedDistance(
        closedBoundingWidth,
        CASE_HEIGHT,
        fov,
        aspect,
        safeWidthRatio,
        safeHeightRatio
      ) + 0.1
    const clearY = computeVerticalClearOffset(dist, fov, size)
    return {
      pos: [dist * 0.16, dist * 0.04 + clearY, dist * 0.98],
      target: [0, clearY, 0],
      minDist: Math.max(2.0, dist * 0.82),
      maxDist: dist * 2.2,
    }
  }, [camera.fov, isDiscRemoved, isOpen, size])

  const prevOpenRef = useRef(isOpen)
  const playbackPhaseRef = useRef(playbackPhase)
  playbackPhaseRef.current = playbackPhase

  useEffect(() => {
    const controls = controlsRef.current

    if (playbackTimelineRef.current) {
      playbackTimelineRef.current.kill()
      playbackTimelineRef.current = null
    }

    if (playbackPhase === 'launching') {
      if (activeTweenRef.current) {
        activeTweenRef.current.kill()
        activeTweenRef.current = null
      }

      if (launchMode === 'direct') {
        discLaunchRef.current = { active: false, orientBlend: 0, approach: 0, spinZ: 0 }
        if (blackoutRef?.current) {
          playbackTimelineRef.current = gsap.to(blackoutRef.current, {
            opacity: 1,
            duration: reducedMotion ? 0.12 : 0.18,
            ease: 'power2.inOut',
            onComplete: () => {
              playbackTimelineRef.current = null
              onLaunchComplete?.()
            },
          })
        } else {
          onLaunchComplete?.()
        }
        return () => {
          if (playbackTimelineRef.current) playbackTimelineRef.current.kill()
        }
      }

      savedInspectPoseRef.current = {
        camPos: camera.position.clone(),
        target: controls ? controls.target.clone() : new THREE.Vector3(...DISC_INSPECT_POSITION),
      }

      if (reducedMotion) {
        if (blackoutRef?.current) {
          playbackTimelineRef.current = gsap.to(blackoutRef.current, {
            opacity: 1,
            duration: 0.2,
            ease: 'power2.out',
            onComplete: () => onLaunchComplete?.(),
          })
        } else {
          onLaunchComplete?.()
        }
        return () => {
          if (playbackTimelineRef.current) playbackTimelineRef.current.kill()
        }
      }

      discLaunchRef.current.active = true
      discLaunchRef.current.orientBlend = 0
      discLaunchRef.current.approach = 0
      discLaunchRef.current.spinZ = 0

      const tl = gsap.timeline({
        onComplete: () => {
          playbackTimelineRef.current = null
          onLaunchComplete?.()
        },
      })

      tl.to(
        discLaunchRef.current,
        {
          orientBlend: 1,
          duration: 0.48,
          ease: 'power2.inOut',
        },
        0
      )
        .to(
          discLaunchRef.current,
          {
            spinZ: Math.PI * 6,
            duration: 1.34,
            ease: 'power2.in',
          },
          0
        )
        .to(
          discLaunchRef.current,
          {
            approach: 1,
            duration: 1.06,
            ease: 'power3.in',
          },
          0.26
        )

      if (blackoutRef?.current) {
        tl.to(
          blackoutRef.current,
          {
            opacity: 1,
            duration: 0.68,
            ease: 'power2.inOut',
          },
          0.66
        )
      }

      playbackTimelineRef.current = tl
    } else if (playbackPhase === 'returning') {
      if (launchMode === 'direct') {
        discLaunchRef.current = { active: false, orientBlend: 0, approach: 0, spinZ: 0 }
        if (blackoutRef?.current) {
          playbackTimelineRef.current = gsap.to(blackoutRef.current, {
            opacity: 0,
            duration: reducedMotion ? 0.12 : 0.24,
            ease: 'power2.out',
            onComplete: () => {
              playbackTimelineRef.current = null
              onReturnComplete?.()
            },
          })
        } else {
          onReturnComplete?.()
        }
        return () => {
          if (playbackTimelineRef.current) playbackTimelineRef.current.kill()
        }
      }

      if (savedInspectPoseRef.current) {
        camera.position.copy(savedInspectPoseRef.current.camPos)
        if (controls) {
          controls.target.copy(savedInspectPoseRef.current.target)
          controls.update()
        }
      }

      if (reducedMotion) {
        discLaunchRef.current = { active: false, orientBlend: 0, approach: 0, spinZ: 0 }
        if (blackoutRef?.current) {
          playbackTimelineRef.current = gsap.to(blackoutRef.current, {
            opacity: 0,
            duration: 0.2,
            ease: 'power2.out',
            onComplete: () => {
              playbackTimelineRef.current = null
              onReturnComplete?.()
            },
          })
        } else {
          onReturnComplete?.()
        }
        return () => {
          if (playbackTimelineRef.current) playbackTimelineRef.current.kill()
        }
      }

      discLaunchRef.current.active = true
      const tl = gsap.timeline({
        onComplete: () => {
          discLaunchRef.current = { active: false, orientBlend: 0, approach: 0, spinZ: 0 }
          playbackTimelineRef.current = null
          onReturnComplete?.()
        },
      })

      if (blackoutRef?.current) {
        tl.to(
          blackoutRef.current,
          {
            opacity: 0,
            duration: 0.6,
            ease: 'power2.out',
          },
          0
        )
      }

      tl.to(
        discLaunchRef.current,
        {
          spinZ: Math.PI * 8,
          duration: 0.96,
          ease: 'power2.out',
        },
        0
      )
        .to(
          discLaunchRef.current,
          {
            approach: 0,
            duration: 0.92,
            ease: 'power3.out',
          },
          0.04
        )
        .to(
          discLaunchRef.current,
          {
            orientBlend: 0,
            duration: 0.72,
            ease: 'power2.out',
          },
          0.26
        )

      playbackTimelineRef.current = tl
    } else if (playbackPhase === 'idle') {
      discLaunchRef.current = { active: false, orientBlend: 0, approach: 0, spinZ: 0 }
      if (blackoutRef?.current) {
        blackoutRef.current.style.opacity = '0'
      }
    }

    return () => {
      if (playbackTimelineRef.current) {
        playbackTimelineRef.current.kill()
        playbackTimelineRef.current = null
      }
    }
  }, [playbackPhase, launchMode, reducedMotion, camera, blackoutRef, onLaunchComplete, onReturnComplete])

  const getCollectionMargins = useCallback(
    (viewportSize) => {
      if (!heroCollectionLayout) return null
      const h = Math.max(viewportSize.height, 1)
      const w = Math.max(viewportSize.width, 1)
      const isCompactH = h < 560
      const isMobileW = w < 640
      return {
        // Reserve top band for distributed navbar + oversized SEPH wordmark above carousel
        topPx: isCompactH
          ? Math.round(h * 0.24)
          : isMobileW
            ? Math.min(205, Math.max(152, Math.round(h * 0.23)))
            : Math.min(268, Math.max(185, Math.round(h * 0.27))),
        bottomPx: isCompactH ? 128 : isMobileW ? 196 : 196,
        sidePx: isMobileW ? 26 : 64,
      }
    },
    [heroCollectionLayout]
  )

  useEffect(() => {
    if (playbackPhaseRef.current !== 'idle') return
    const controls = controlsRef.current
    const isInspecting = viewMode === 'entering' || viewMode === 'inspect'
    const wasOpen = prevOpenRef.current
    prevOpenRef.current = isOpen

    const pose = isInspecting
      ? getInspectionPose()
      : {
          ...computeCollectionPose(size, camera.fov || 34, getCollectionMargins(size)),
          minDist: 2.0,
          maxDist: 16.0,
        }

    if (controls) {
      controls.minDistance = pose.minDist
      controls.maxDistance = pose.maxDist
    }

    if (activeTweenRef.current) {
      activeTweenRef.current.kill()
      activeTweenRef.current = null
    }

    if (reducedMotion) {
      camera.position.set(...pose.pos)
      if (controls) {
        controls.target.set(...pose.target)
        controls.update()
      } else {
        camera.lookAt(...pose.target)
      }
      return
    }

    const state = {
      cx: camera.position.x,
      cy: camera.position.y,
      cz: camera.position.z,
      tx: controls ? controls.target.x : 0,
      ty: controls ? controls.target.y : -0.05,
      tz: controls ? controls.target.z : -0.45,
    }

    let duration = viewMode === 'exiting' ? 0.88 : 0.95
    let delay = 0
    let ease = 'power3.inOut'

    if (viewMode === 'inspect' && !wasOpen && isOpen) {
      duration = 0.72
      delay = 0
      ease = 'power2.out'
    } else if (viewMode === 'inspect' && wasOpen && !isOpen) {
      duration = 0.88
      delay = 0.16
      ease = 'power2.inOut'
    }

    activeTweenRef.current = gsap.to(state, {
      cx: pose.pos[0],
      cy: pose.pos[1],
      cz: pose.pos[2],
      tx: pose.target[0],
      ty: pose.target[1],
      tz: pose.target[2],
      duration,
      delay,
      ease,
      onUpdate: () => {
        camera.position.set(state.cx, state.cy, state.cz)
        if (controls) {
          controls.target.set(state.tx, state.ty, state.tz)
          controls.update()
        } else {
          camera.lookAt(state.tx, state.ty, state.tz)
        }
      },
      onComplete: () => {
        activeTweenRef.current = null
      },
    })

    return () => {
      if (activeTweenRef.current) {
        activeTweenRef.current.kill()
        activeTweenRef.current = null
      }
    }
  }, [viewMode, isOpen, getInspectionPose, getCollectionMargins, resetToken, reducedMotion, camera, size])

  const handleOrbitStart = () => {
    if (activeTweenRef.current) {
      activeTweenRef.current.kill()
      activeTweenRef.current = null
    }
  }

  useFrame((_, rawDelta) => {
    // Live frame-time sampler for adaptive GPU quality downgrade
    if (rawDelta > 0 && rawDelta < 0.2 && qualityConfig.tier !== 'low') {
      const perf = perfMonitorRef.current
      if (perf.cooldown > 0) {
        perf.cooldown -= rawDelta
      } else {
        perf.frames += 1
        perf.accumTime += rawDelta
        if (perf.accumTime >= 2.5) {
          const avgFps = perf.frames / perf.accumTime
          perf.frames = 0
          perf.accumTime = 0
          if (
            (qualityConfig.tier === 'high' && avgFps < 38) ||
            (qualityConfig.tier === 'medium' && avgFps < 30)
          ) {
            perf.cooldown = 4.0
            onDowngradeQuality?.()
          }
        }
      }
    }

    const dt = Math.min(rawDelta, 0.05)
    const count = editions.length
    const motion = collectionMotionRef.current

    if (viewMode === 'collection') {
      if (reducedMotion) {
        motion.scrollPos = motion.snapTarget
        motion.velocity = 0
        motion.isStepping = false
        motion.browseIntensity = 0
      } else if (motion.isStepping) {
        const prevPos = motion.scrollPos
        const stepLerp = 1 - Math.exp(-6.2 * dt)
        motion.scrollPos = THREE.MathUtils.lerp(motion.scrollPos, motion.snapTarget, stepLerp)
        motion.velocity = (motion.scrollPos - prevPos) / Math.max(dt, 0.008)

        if (Math.abs(motion.snapTarget - motion.scrollPos) < 0.005) {
          motion.scrollPos = motion.snapTarget
          motion.velocity = 0
          motion.isStepping = false
        }
      } else if (!motion.isDragging) {
        motion.scrollPos += motion.velocity * dt
        motion.velocity *= Math.exp(-4.2 * dt)

        if (Math.abs(motion.velocity) < 0.45) {
          motion.snapTarget = Math.round(motion.scrollPos)
          const snapLerp = 1 - Math.exp(-7.8 * dt)
          motion.scrollPos = THREE.MathUtils.lerp(motion.scrollPos, motion.snapTarget, snapLerp)
        } else {
          motion.snapTarget = Math.round(motion.scrollPos)
        }

        const wrappedNearest = wrapIndex(Math.round(motion.scrollPos), count)
        if (wrappedNearest !== motion.reportedIndex) {
          motion.reportedIndex = wrappedNearest
          onActiveIndexChange(wrappedNearest)
        }
      } else {
        motion.snapTarget = Math.round(motion.scrollPos)
        const wrappedNearest = wrapIndex(motion.snapTarget, count)
        if (wrappedNearest !== motion.reportedIndex) {
          motion.reportedIndex = wrappedNearest
          onActiveIndexChange(wrappedNearest)
        }
      }

      const travelRemaining = Math.abs(motion.snapTarget - motion.scrollPos)
      const stepArc = motion.isStepping
        ? Math.sin(Math.min(travelRemaining, 1) * Math.PI) * 0.95 +
          Math.min(travelRemaining, 1) * 0.35
        : Math.min(travelRemaining, 1.0) * 0.85
      const targetBrowse = reducedMotion
        ? 0
        : THREE.MathUtils.clamp(
            Math.abs(motion.velocity) * 0.42 + stepArc + (motion.isDragging ? 0.62 : 0),
            0,
            1
          )
      const browseRate = targetBrowse > motion.browseIntensity ? 9.5 : 3.2
      motion.browseIntensity = THREE.MathUtils.lerp(
        motion.browseIntensity,
        targetBrowse,
        1 - Math.exp(-browseRate * dt)
      )

      if (!activeTweenRef.current) {
        const base = computeCollectionPose(size, camera.fov || 34, getCollectionMargins(size))
        const px = !reducedMotion && pointerOffsetRef.current ? pointerOffsetRef.current.x : 0
        const py = !reducedMotion && pointerOffsetRef.current ? pointerOffsetRef.current.y : 0
        const b = motion.browseIntensity
        const velShift = THREE.MathUtils.clamp(motion.velocity * 0.12, -0.34, 0.34)
        const velDolly = b * 0.36

        const targetCamX = base.pos[0] + px * 0.22 + velShift
        const targetCamY = base.pos[1] - py * 0.13 + b * 0.1
        const targetCamZ = base.pos[2] + velDolly
        const camLerp = reducedMotion ? 1 : 1 - Math.exp(-5.8 * dt)

        camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, camLerp)
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY, camLerp)
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, camLerp)

        if (controlsRef.current) {
          controlsRef.current.target.set(
            base.target[0] + px * 0.06 + velShift * 0.35,
            base.target[1] - py * 0.04,
            base.target[2]
          )
          controlsRef.current.update()
        }
      }
    } else if (viewMode === 'entering') {
      const targetCongruent = nearestCongruent(motion.scrollPos, activeIndex, count)
      const snapLerp = reducedMotion ? 1 : 1 - Math.exp(-10 * dt)
      motion.scrollPos = THREE.MathUtils.lerp(motion.scrollPos, targetCongruent, snapLerp)
      motion.snapTarget = targetCongruent
      motion.velocity = 0
      motion.browseIntensity = THREE.MathUtils.lerp(
        motion.browseIntensity,
        0,
        reducedMotion ? 1 : 1 - Math.exp(-10 * dt)
      )
    } else if (viewMode === 'exiting') {
      motion.browseIntensity = THREE.MathUtils.lerp(
        motion.browseIntensity,
        0,
        reducedMotion ? 1 : 1 - Math.exp(-8 * dt)
      )
    } else if (
      viewMode === 'inspect' &&
      playbackPhase === 'idle' &&
      !activeTweenRef.current &&
      controlsRef.current
    ) {
      const controls = controlsRef.current
      const aspect = size.width / Math.max(size.height, 1)
      const fov = camera.fov || 34
      const { safeHeightRatio, safeWidthRatio } = computeSafeRatios(size)

      let objW = CASE_WIDTH
      let objH = CASE_HEIGHT
      let objD = CASE_DEPTH

      if (isDiscRemoved) {
        const d = DISC_OUTER_RADIUS * 2
        objW = d
        objH = d
        objD = d
      } else if (isOpen) {
        objW = CASE_WIDTH * 2 + CASE_DEPTH + 0.1
        objH = CASE_HEIGHT
        objD = 0.2
      }

      const { camRight, camUp, camFwd, rayDir } = mathScratch.current
      camera.matrixWorld.extractBasis(camRight, camUp, camFwd)

      const projW =
        Math.abs(camRight.x) * objW + Math.abs(camRight.y) * objH + Math.abs(camRight.z) * objD
      const projH =
        Math.abs(camUp.x) * objW + Math.abs(camUp.y) * objH + Math.abs(camUp.z) * objD
      const projHalfDepth =
        0.5 * (Math.abs(camFwd.x) * objW + Math.abs(camFwd.y) * objH + Math.abs(camFwd.z) * objD)

      const requiredDist =
        computeFittedDistance(projW, projH, fov, aspect, safeWidthRatio, safeHeightRatio) +
        projHalfDepth

      controls.minDistance = Math.max(1.85, requiredDist * 0.94)

      const curDist = camera.position.distanceTo(controls.target)
      if (curDist < requiredDist - 0.01) {
        const compLerp = reducedMotion ? 1 : 1 - Math.exp(-6.0 * dt)
        const nextDist = THREE.MathUtils.lerp(curDist, requiredDist, compLerp)
        rayDir.subVectors(camera.position, controls.target).normalize()
        camera.position.copy(controls.target).addScaledVector(rayDir, nextDist)
        controls.update()
      }
    }

    const tEntrance = animState.current.entrance
    const tIsolate = animState.current.isolate
    const b = motion.browseIntensity
    const twoPiOverN = (Math.PI * 2) / Math.max(count, 1)

    for (let i = 0; i < count; i++) {
      const group = itemRefs.current[i]
      if (!group) continue

      let u = ((i - motion.scrollPos) % count + count) % count
      if (u > count / 2) u -= count

      const phi = u * twoPiOverN
      const sinPhi = Math.sin(phi)
      const cosPhi = Math.cos(phi)

      const stackX = sinPhi * 0.85
      const stackY = -sinPhi * 0.34 + (cosPhi - 1) * 0.14
      const stackZ = (cosPhi - 1) * 0.72
      const stackRotX = 0.08
      const stackRotY = 0.95
      const stackRotZ = 0.05

      const arcX = sinPhi * (1.42 + b * 0.14)
      const arcY = (cosPhi - 1) * 0.11 - sinPhi * (0.28 * b)
      const arcZ = (cosPhi - 1) * (1.26 + b * 0.24)

      const spineBrowseAngle = 1.26
      const arcRotX = (1 - cosPhi) * 0.045 + b * 0.09
      const arcRotY = -sinPhi * 0.56 + b * spineBrowseAngle
      const arcRotZ = -sinPhi * 0.028 + b * 0.048

      const baseX = THREE.MathUtils.lerp(stackX, arcX, tEntrance)
      const baseY = THREE.MathUtils.lerp(stackY, arcY, tEntrance)
      const baseZ = THREE.MathUtils.lerp(stackZ, arcZ, tEntrance)
      const baseRotX = THREE.MathUtils.lerp(stackRotX, arcRotX, tEntrance)
      const baseRotY = THREE.MathUtils.lerp(stackRotY, arcRotY, tEntrance)
      const baseRotZ = THREE.MathUtils.lerp(stackRotZ, arcRotZ, tEntrance)

      const isSelected = i === activeIndex
      if (isSelected) {
        group.position.set(
          THREE.MathUtils.lerp(baseX, 0, tIsolate),
          THREE.MathUtils.lerp(baseY, 0, tIsolate),
          THREE.MathUtils.lerp(baseZ, 0, tIsolate)
        )
        group.rotation.set(
          THREE.MathUtils.lerp(baseRotX, 0, tIsolate),
          THREE.MathUtils.lerp(baseRotY, 0, tIsolate),
          THREE.MathUtils.lerp(baseRotZ, 0, tIsolate)
        )
        group.visible = true
      } else {
        const dir = u >= 0 ? 1 : -1
        group.position.set(
          baseX + dir * tIsolate * 2.8,
          baseY - tIsolate * 0.34,
          baseZ - tIsolate * 2.8
        )
        group.rotation.set(baseRotX, baseRotY - dir * tIsolate * 0.42, baseRotZ)
        group.visible = tIsolate < 0.96
      }
    }
  })

  const orbitEnabled = viewMode === 'inspect' && playbackPhase === 'idle' && !isDraggingDisc

  return (
    <>
      <StudioEnvironment
        isDiscRemoved={isDiscRemoved && viewMode === 'inspect'}
        qualityConfig={qualityConfig}
        transparentBackground={transparentBackground}
      />

      <group name="steelbook-collection">
        {editions.map((edition, idx) => {
          const isSelected = idx === activeIndex
          const canInteractCase = isSelected && viewMode === 'inspect' && playbackPhase === 'idle'

          return (
            <group
              key={edition.id}
              ref={(el) => {
                itemRefs.current[idx] = el
              }}
            >
              <SteelBookCase
                edition={edition}
                resources={sharedResources}
                isInteractive={canInteractCase}
                isDiscInteractive={canInteractCase}
                enableParallax={canInteractCase}
                canClickSelect={viewMode === 'collection' && playbackPhase === 'idle'}
                isOpen={isSelected ? isOpen : false}
                isDiscRemoved={isSelected ? isDiscRemoved : false}
                isDiscExtractedReady={isSelected ? isDiscExtractedReady : false}
                discLaunchRef={isSelected ? discLaunchRef : undefined}
                discScreenPosRef={isSelected ? discScreenPosRef : undefined}
                onSelect={() => {
                  if (viewMode !== 'collection' || playbackPhase !== 'idle') return
                  if (sideCasesRotateOnly) {
                    const motion = collectionMotionRef.current
                    const targetCongruent = nearestCongruent(motion.scrollPos, idx, editions.length)
                    const isSteppingToThis =
                      motion.isStepping &&
                      wrapIndex(motion.snapTarget, editions.length) === idx
                    const isActiveCentered =
                      idx === activeIndex &&
                      (isSteppingToThis ||
                        (Math.abs(motion.scrollPos - targetCongruent) < 0.25 &&
                          Math.abs(motion.velocity) < 0.45))

                    if (!isActiveCentered) {
                      motion.snapTarget = targetCongruent
                      motion.isStepping = true
                      motion.velocity = 0
                      motion.reportedIndex = idx
                      onActiveIndexChange(idx)
                      return
                    }
                    motion.isStepping = false
                    motion.velocity = 0
                  }
                  onSelectEdition(idx)
                }}
                onToggleOpen={onToggleOpen}
                onToggleDisc={onToggleDisc}
                onPlayDisc={onPlayDisc}
                onDiscHoverChange={isSelected ? onDiscHoverChange : undefined}
                onDiscDragChange={setIsDraggingDisc}
                pointerOffsetRef={pointerOffsetRef}
                reducedMotion={reducedMotion}
              />
            </group>
          )
        })}
      </group>

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={orbitEnabled}
        enableDamping
        dampingFactor={0.055}
        rotateSpeed={0.72}
        zoomSpeed={0.7}
        enablePan={false}
        minPolarAngle={0.18}
        maxPolarAngle={Math.PI - 0.18}
        onStart={handleOrbitStart}
      />
    </>
  )
}

function WebGLFallbackView({ editions, activeIndex, onPlayEdition, reason }) {
  const activeEdition = editions[activeIndex] || editions[0]
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#080808] px-6 text-center text-[#F2F0E9]">
      <div className="w-full max-w-[240px] overflow-hidden rounded-lg border border-[#F2F0E9]/15 bg-[#121418] shadow-2xl sm:max-w-[280px]">
        <img
          src={encodeURI(decodeURI(activeEdition.artworkUrl))}
          alt={activeEdition.title}
          className="aspect-[135/171] w-full object-cover"
        />
      </div>
      <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-[#F2F0E9]/55">
        {reason || 'Interactive 3D unavailable on this device'}
      </p>
      <button
        type="button"
        onClick={() => onPlayEdition?.(activeIndex)}
        className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#B91C1C]/70 bg-[#080808] px-5 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9] transition-colors hover:border-[#B91C1C]"
      >
        Watch Edit
      </button>
    </div>
  )
}

export default function SteelBookStage({
  editions,
  activeIndex,
  stepSignal,
  onActiveIndexChange,
  viewMode,
  playbackPhase = 'idle',
  launchMode = 'disc',
  sideCasesRotateOnly = false,
  showOpenDiscPlayHint = false,
  onLaunchComplete,
  onReturnComplete,
  onSelectEdition,
  isOpen,
  isDiscRemoved,
  isDiscExtractedReady = false,
  isCaseOpenedReady = false,
  onToggleOpen,
  onToggleDisc,
  onPlayDisc,
  onPlayDirect,
  onUserExplore,
  onStageReady,
  embedded = false,
  paused = false,
  heroCollectionLayout = false,
  transparentBackground = false,
  resetToken,
  reducedMotion,
}) {
  const containerRef = useRef()
  const blackoutRef = useRef()
  const discScreenPosRef = useRef()
  const pointerOffsetRef = useRef({ x: 0, y: 0 })

  const [webglSupported] = useState(() => isWebGLAvailable())
  const [contextLost, setContextLost] = useState(false)
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  )
  const [isDraggingCollection, setIsDraggingCollection] = useState(false)
  const [isDiscHovered, setIsDiscHovered] = useState(false)
  const [isCoarsePointer, setIsCoarsePointer] = useState(false)

  const initialTierRef = useRef(detectInitialQualityTier())
  const [qualityTier, setQualityTier] = useState(initialTierRef.current)
  const qualityConfig = QUALITY_PRESETS[qualityTier]
  const initialPreset = QUALITY_PRESETS[initialTierRef.current]

  const handleDowngradeQuality = useCallback(() => {
    setQualityTier((prev) => {
      if (prev === 'high') return 'medium'
      if (prev === 'medium') return 'low'
      return prev
    })
  }, [])

  // Suspend WebGL render loop automatically when the browser tab is hidden
  useEffect(() => {
    const onVisChange = () => setIsTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisChange)
    return () => document.removeEventListener('visibilitychange', onVisChange)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(hover: none) and (pointer: coarse)')
    setIsCoarsePointer(mq.matches)
    const onChange = (e) => setIsCoarsePointer(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!isDiscRemoved || playbackPhase !== 'idle') {
      setIsDiscHovered(false)
    }
  }, [isDiscRemoved, playbackPhase])

  const collectionMotionRef = useRef({
    scrollPos: activeIndex,
    snapTarget: activeIndex,
    isStepping: false,
    velocity: 0,
    browseIntensity: 0,
    isDragging: false,
    reportedIndex: activeIndex,
  })

  const lastStepSeqRef = useRef(stepSignal?.seq || 0)
  useEffect(() => {
    if (!stepSignal || stepSignal.seq === lastStepSeqRef.current) return
    lastStepSeqRef.current = stepSignal.seq
    if (viewMode !== 'collection') return

    const motion = collectionMotionRef.current
    const baseTarget = motion.isStepping
      ? motion.snapTarget
      : Math.round(motion.scrollPos)
    motion.snapTarget = baseTarget + stepSignal.delta
    motion.isStepping = true
    motion.velocity = 0
    const nextIdx = wrapIndex(motion.snapTarget, editions.length)
    motion.reportedIndex = nextIdx
    if (nextIdx !== activeIndex) {
      onActiveIndexChange(nextIdx)
    }
  }, [stepSignal, viewMode, editions.length, activeIndex, onActiveIndexChange])

  const dragTrackRef = useRef({
    down: false,
    pointerId: null,
    draggingHorizontal: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
  })

  useEffect(() => {
    if (viewMode !== 'collection') {
      dragTrackRef.current.down = false
      dragTrackRef.current.pointerId = null
      dragTrackRef.current.draggingHorizontal = false
      collectionMotionRef.current.isDragging = false
      setIsDraggingCollection(false)
      return
    }

    const handleWindowMove = (e) => {
      const track = dragTrackRef.current
      if (!track.down || e.pointerId !== track.pointerId) return

      const dxTotal = e.clientX - track.startX
      const dyTotal = e.clientY - track.startY

      if (!track.draggingHorizontal) {
        if (Math.hypot(dxTotal, dyTotal) < 6) return
        if (Math.abs(dyTotal) > Math.abs(dxTotal) * 1.15) {
          track.down = false
          track.pointerId = null
          return
        }
        track.draggingHorizontal = true
        collectionMotionRef.current.isDragging = true
        collectionMotionRef.current.isStepping = false
        setIsDraggingCollection(true)
        onUserExplore?.()
      }

      const now = performance.now()
      const dt = Math.max((now - track.lastTime) / 1000, 0.008)
      const dx = e.clientX - track.lastX
      track.lastX = e.clientX
      track.lastTime = now

      const sensitivity = 0.0036
      const deltaScroll = -dx * sensitivity

      collectionMotionRef.current.scrollPos += deltaScroll
      const instVel = THREE.MathUtils.clamp(deltaScroll / dt, -5.8, 5.8)
      collectionMotionRef.current.velocity = THREE.MathUtils.lerp(
        collectionMotionRef.current.velocity,
        instVel,
        0.45
      )
    }

    const handleWindowUp = (e) => {
      const track = dragTrackRef.current
      if (!track.down || e.pointerId !== track.pointerId) return
      track.down = false
      track.pointerId = null
      track.draggingHorizontal = false
      collectionMotionRef.current.isDragging = false
      setIsDraggingCollection(false)
    }

    window.addEventListener('pointermove', handleWindowMove)
    window.addEventListener('pointerup', handleWindowUp)
    window.addEventListener('pointercancel', handleWindowUp)

    return () => {
      window.removeEventListener('pointermove', handleWindowMove)
      window.removeEventListener('pointerup', handleWindowUp)
      window.removeEventListener('pointercancel', handleWindowUp)
    }
  }, [viewMode, onUserExplore])

  const handlePointerDown = (e) => {
    if (viewMode !== 'collection' || dragTrackRef.current.down) return
    dragTrackRef.current = {
      down: true,
      pointerId: e.pointerId,
      draggingHorizontal: false,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
    }
  }

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    if (viewMode !== 'collection' && !embedded) return

    const onWheelNative = (e) => {
      if (viewMode !== 'collection') {
        // When embedded and inspecting an open/closed case, keep wheel inside OrbitControls
        if (embedded) e.preventDefault()
        return
      }

      const absX = Math.abs(e.deltaX)
      const absY = Math.abs(e.deltaY)

      // In embedded portfolio mode, vertical wheel scrolls the page naturally;
      // horizontal trackpad swipes (or Shift+Wheel) browse the 3D SteelBooks.
      if (embedded && !e.shiftKey && absY >= absX) {
        return
      }

      e.preventDefault()
      onUserExplore?.()

      const primaryDelta = absX > absY ? e.deltaX : e.deltaY
      if (Math.abs(primaryDelta) < 1) return

      const motion = collectionMotionRef.current
      motion.isStepping = false
      motion.velocity = THREE.MathUtils.clamp(motion.velocity + primaryDelta * 0.0072, -5.0, 5.0)
    }

    el.addEventListener('wheel', onWheelNative, { passive: false })
    return () => el.removeEventListener('wheel', onWheelNative)
  }, [viewMode, embedded, onUserExplore])

  const handlePointerMove = (e) => {
    if (isCoarsePointer) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    pointerOffsetRef.current.x = THREE.MathUtils.clamp(nx, -1, 1)
    pointerOffsetRef.current.y = THREE.MathUtils.clamp(ny, -1, 1)
  }

  const handlePointerLeave = () => {
    pointerOffsetRef.current.x = 0
    pointerOffsetRef.current.y = 0
  }

  const renderFallback = (msg) => (
    <WebGLFallbackView
      editions={editions}
      activeIndex={activeIndex}
      onPlayEdition={onPlayDirect}
      reason={msg}
    />
  )

  // Signal readiness immediately if WebGL is unavailable so entrance never blocks
  useEffect(() => {
    if (!webglSupported) {
      onStageReady?.()
    }
  }, [webglSupported, onStageReady])

  return (
    <WebGLErrorBoundary fallback={renderFallback}>
      <div
        ref={containerRef}
        className={`relative h-full w-full select-none ${
          viewMode === 'collection'
            ? isDraggingCollection
              ? 'cursor-grabbing touch-pan-y'
              : 'cursor-grab touch-pan-y'
            : 'touch-none'
        }`}
        style={{
          backgroundColor: transparentBackground ? 'transparent' : PALETTE.background,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {!webglSupported || contextLost ? (
          renderFallback(
            contextLost
              ? 'WebGL context interrupted — tap Watch Edit to play directly'
              : '3D acceleration unavailable — tap Watch Edit to play directly'
          )
        ) : (
          <Canvas
            shadows={qualityConfig.shadows}
            frameloop={
              playbackPhase === 'playing' || isTabHidden || paused ? 'never' : 'always'
            }
            dpr={[1, qualityConfig.maxDpr]}
            camera={{ position: [0, 0.14, 5.2], fov: 34, near: 0.1, far: 40 }}
            gl={{
              alpha: true,
              antialias: initialPreset.antialias,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.18,
            }}
            onCreated={({ gl, scene }) => {
              if (transparentBackground) {
                scene.background = null
                gl.setClearColor(0x000000, 0)
              }
              const canvas = gl.domElement
              canvas.addEventListener('webglcontextlost', (ev) => {
                ev.preventDefault()
                setContextLost(true)
              })
              canvas.addEventListener('webglcontextrestored', () => {
                setContextLost(false)
              })
              onStageReady?.()
            }}
          >
            <SceneOrchestrator
              editions={editions}
              activeIndex={activeIndex}
              onActiveIndexChange={onActiveIndexChange}
              viewMode={viewMode}
              playbackPhase={playbackPhase}
              launchMode={launchMode}
              sideCasesRotateOnly={sideCasesRotateOnly}
              onLaunchComplete={onLaunchComplete}
              onReturnComplete={onReturnComplete}
              blackoutRef={blackoutRef}
              discScreenPosRef={discScreenPosRef}
              onSelectEdition={onSelectEdition}
              isOpen={isOpen}
              isDiscRemoved={isDiscRemoved}
              isDiscExtractedReady={isDiscExtractedReady}
              onToggleOpen={onToggleOpen}
              onToggleDisc={onToggleDisc}
              onPlayDisc={onPlayDisc}
              onDiscHoverChange={setIsDiscHovered}
              resetToken={resetToken}
              reducedMotion={reducedMotion}
              collectionMotionRef={collectionMotionRef}
              pointerOffsetRef={pointerOffsetRef}
              qualityConfig={qualityConfig}
              initialTextureScale={initialPreset.textureScale}
              initialAnisotropy={initialPreset.anisotropy}
              onDowngradeQuality={handleDowngradeQuality}
              heroCollectionLayout={heroCollectionLayout}
              transparentBackground={transparentBackground}
            />
          </Canvas>
        )}

        {/* Minimal frameless white triangular play icon (+ optional Play Video hint) projected at the disc center */}
        {(() => {
          const showOpenPlayOverlay =
            showOpenDiscPlayHint &&
            viewMode === 'inspect' &&
            isOpen &&
            !isDiscRemoved &&
            isCaseOpenedReady &&
            playbackPhase === 'idle'
          const showExtractedPlayOverlay =
            viewMode === 'inspect' &&
            isDiscRemoved &&
            isDiscExtractedReady &&
            playbackPhase === 'idle' &&
            (showOpenDiscPlayHint || isCoarsePointer || isDiscHovered)
          const showOverlay = showOpenPlayOverlay || showExtractedPlayOverlay

          return (
            <div
              ref={discScreenPosRef}
              aria-hidden="true"
              style={{ left: 0, top: 0 }}
              className="pointer-events-none fixed z-20 flex flex-col items-center gap-1.5"
            >
              <svg
                viewBox="0 0 24 24"
                className={`h-6 w-6 fill-[#F2F0E9] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] transition-all duration-200 ease-out ${
                  showOverlay
                    ? isDiscHovered
                      ? 'scale-110 opacity-100'
                      : 'scale-100 opacity-90'
                    : 'scale-75 opacity-0'
                }`}
              >
                <polygon points="7,4 20,12 7,20" />
              </svg>

              {showOpenDiscPlayHint && showOverlay && (
                <span
                  className="whitespace-nowrap font-manrope text-[11px] font-medium tracking-[0.04em] text-[#F1E9DA]/90 drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)] transition-all duration-200"
                >
                  Play Video
                </span>
              )}
            </div>
          )
        })()}

        {/* Cinematic blackout layer driven directly by GSAP during disc approach / return */}
        <div
          ref={blackoutRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none fixed inset-0 z-30 bg-[#080808]"
        />
      </div>
    </WebGLErrorBoundary>
  )
}
