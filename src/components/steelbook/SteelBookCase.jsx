import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import gsap from 'gsap'
import {
  CASE_WIDTH,
  CASE_DEPTH,
  BACK_PLATE_THICKNESS,
  FRONT_PLATE_THICKNESS,
  FRONT_RIM_HEIGHT,
  RIM_WALL_WIDTH,
  SPINE_THICKNESS,
  SPINE_HEIGHT,
  MAX_OPEN_ANGLE,
  BACK_Z_OUTER,
  BACK_Z_FLOOR,
  DISC_SEATED_Z,
  DISC_INSPECT_POSITION,
  CASE_RECEDE_OFFSET,
} from './steelbookConstants'
import {
  createFrontCoverTexture,
  createSpineTexture,
  createBackCoverTexture,
  createDiscTopTexture,
} from './steelbookTextures'
import DiscTray from './DiscTray'
import BluRayDisc from './BluRayDisc'

/**
 * Modular 3D Blu-ray SteelBook assembly.
 * Shares common geometries/materials via `resources` while maintaining
 * per-project cover, spine, back, and disc label textures.
 */
export default function SteelBookCase({
  edition,
  resources,
  isInteractive = true,
  isDiscInteractive,
  enableParallax = true,
  canClickSelect = false,
  isOpen = false,
  isDiscRemoved = false,
  isDiscExtractedReady = false,
  discLaunchRef,
  discScreenPosRef,
  onSelect,
  onToggleOpen,
  onToggleDisc,
  onPlayDisc,
  onDiscHoverChange,
  onDiscDragChange,
  pointerOffsetRef,
  reducedMotion = false,
}) {
  const rootRef = useRef()
  const caseAssemblyRef = useRef()
  const spinePivotRef = useRef()
  const frontPivotRef = useRef()
  const discCarrierRef = useRef()

  const animState = useRef({
    open: isOpen ? 1 : 0,
    discLift: isDiscRemoved ? 1 : 0,
    discFlight: isDiscRemoved ? 1 : 0,
  })
  const openTweenRef = useRef(null)
  const discTimelineRef = useRef(null)

  const [coverImage, setCoverImage] = useState(null)
  const [discImage, setDiscImage] = useState(null)
  const [isCaseHovered, setIsCaseHovered] = useState(false)
  const hoverFeedbackRef = useRef({ z: 0, rotY: 0 })
  const casePointerDown = useRef({ x: 0, y: 0, pointerId: null, active: false })
  const launchScratch = useRef({
    origin: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    lookMat: new THREE.Matrix4(),
    targetQuat: new THREE.Quaternion(),
    identityQuat: new THREE.Quaternion(),
    upVec: new THREE.Vector3(0, 1, 0),
  })

  useEffect(() => {
    const hoverable = (isInteractive && !isOpen) || canClickSelect
    if (!hoverable) {
      setIsCaseHovered(false)
      return
    }
    if (isCaseHovered) {
      document.body.style.cursor = 'pointer'
      return () => {
        document.body.style.cursor = 'auto'
      }
    }
    return undefined
  }, [isInteractive, isOpen, canClickSelect, isCaseHovered])

  const { geometries, materials: sharedMaterials, textures: sharedTextures } = resources

  useEffect(() => {
    let cancelled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (!cancelled) setCoverImage(img)
    }
    img.onerror = () => {
      if (!cancelled) setCoverImage(null)
    }
    img.src = edition.artworkUrl
    return () => {
      cancelled = true
    }
  }, [edition.artworkUrl])

  useEffect(() => {
    const discUrl = edition.discArtworkUrl || edition.artworkUrl
    if (discUrl === edition.artworkUrl) {
      setDiscImage(coverImage)
      return
    }
    let cancelled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (!cancelled) setDiscImage(img)
    }
    img.onerror = () => {
      if (!cancelled) setDiscImage(coverImage)
    }
    img.src = discUrl
    return () => {
      cancelled = true
    }
  }, [edition.discArtworkUrl, edition.artworkUrl, coverImage])

  // Weighted GSAP hinge opening & closing (anticipates camera pullback on open)
  useEffect(() => {
    if (openTweenRef.current) {
      openTweenRef.current.kill()
      openTweenRef.current = null
    }
    const target = isOpen ? 1 : 0
    if (reducedMotion) {
      animState.current.open = target
      return
    }
    openTweenRef.current = gsap.to(animState.current, {
      open: target,
      duration: isOpen ? 0.92 : 0.88,
      delay: isOpen ? 0.14 : 0,
      ease: 'power3.inOut',
    })
    return () => {
      if (openTweenRef.current) openTweenRef.current.kill()
    }
  }, [isOpen, reducedMotion])

  // Two-stage disc extraction & return trajectory
  useEffect(() => {
    if (discTimelineRef.current) {
      discTimelineRef.current.kill()
      discTimelineRef.current = null
    }
    if (reducedMotion) {
      animState.current.discLift = isDiscRemoved ? 1 : 0
      animState.current.discFlight = isDiscRemoved ? 1 : 0
      return
    }

    const tl = gsap.timeline()
    if (isDiscRemoved) {
      tl.to(animState.current, {
        discLift: 1,
        duration: 0.34,
        ease: 'power2.out',
      }).to(
        animState.current,
        {
          discFlight: 1,
          duration: 0.78,
          ease: 'power3.inOut',
        },
        '-=0.12'
      )
    } else {
      tl.to(animState.current, {
        discFlight: 0,
        duration: 0.72,
        ease: 'power3.inOut',
      }).to(
        animState.current,
        {
          discLift: 0,
          duration: 0.28,
          ease: 'power2.in',
        },
        '-=0.06'
      )
    }

    discTimelineRef.current = tl
    return () => {
      if (discTimelineRef.current) discTimelineRef.current.kill()
    }
  }, [isDiscRemoved, reducedMotion])

  // Only the 4 project-specific printed textures are generated per edition (scaled by hardware tier)
  const editionTextures = useMemo(() => {
    const opts = resources.texOpts || { scale: 1, anisotropy: 8 }
    return {
      frontTex: createFrontCoverTexture(coverImage, edition, opts),
      spineTex: createSpineTexture(edition, opts),
      backTex: createBackCoverTexture(coverImage, edition, opts),
      discTopTex: createDiscTopTexture(discImage || coverImage, edition, opts),
    }
  }, [coverImage, discImage, edition, resources.texOpts])

  useEffect(() => {
    return () => {
      editionTextures.frontTex.dispose()
      editionTextures.spineTex.dispose()
      editionTextures.backTex.dispose()
      editionTextures.discTopTex.dispose()
    }
  }, [editionTextures])

  const editionMaterials = useMemo(() => {
    const frontOuter = new THREE.MeshPhysicalMaterial({
      map: editionTextures.frontTex,
      metalness: 0.18,
      roughness: 0.26,
      roughnessMap: sharedTextures.roughnessMap,
      bumpMap: sharedTextures.bumpMap,
      bumpScale: 0.001,
      clearcoat: 0.52,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.0,
    })

    const backOuter = new THREE.MeshPhysicalMaterial({
      map: editionTextures.backTex,
      metalness: 0.82,
      roughness: 0.24,
      roughnessMap: sharedTextures.roughnessMap,
      bumpMap: sharedTextures.bumpMap,
      bumpScale: 0.0016,
      clearcoat: 0.45,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.35,
    })

    const spineOuter = new THREE.MeshPhysicalMaterial({
      map: editionTextures.spineTex,
      metalness: 0.84,
      roughness: 0.22,
      roughnessMap: sharedTextures.roughnessMap,
      bumpMap: sharedTextures.bumpMap,
      bumpScale: 0.0015,
      clearcoat: 0.48,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.4,
    })

    return {
      frontMaterials: [frontOuter, sharedMaterials.frontInner, sharedMaterials.steelEdge],
      backMaterials: [sharedMaterials.backInner, backOuter, sharedMaterials.steelEdge],
      spineMaterials: [
        sharedMaterials.steelEdge,
        spineOuter,
        sharedMaterials.steelEdge,
        sharedMaterials.steelEdge,
        sharedMaterials.steelEdge,
        sharedMaterials.steelEdge,
      ],
      frontOuter,
      backOuter,
      spineOuter,
    }
  }, [editionTextures, sharedMaterials, sharedTextures])

  useEffect(() => {
    return () => {
      editionMaterials.frontOuter.dispose()
      editionMaterials.backOuter.dispose()
      editionMaterials.spineOuter.dispose()
    }
  }, [editionMaterials])

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const tOpen = animState.current.open
    const tLift = animState.current.discLift
    const tFlight = animState.current.discFlight
    const theta = tOpen * MAX_OPEN_ANGLE

    if (spinePivotRef.current) {
      spinePivotRef.current.rotation.y = -theta * 0.5
    }
    if (frontPivotRef.current) {
      frontPivotRef.current.rotation.y = -theta * 0.5
    }

    const openCenterShift = ((CASE_WIDTH + CASE_DEPTH) * 0.5) * Math.sin(theta * 0.5)
    const caseZ = THREE.MathUtils.lerp(0, CASE_RECEDE_OFFSET[2], tFlight)
    const caseY = THREE.MathUtils.lerp(0, CASE_RECEDE_OFFSET[1], tFlight)
    const caseRotY = THREE.MathUtils.lerp(0, -0.1, tFlight)

    const wantHoverFeedback = !reducedMotion && isCaseHovered && ((isInteractive && !isOpen) || canClickSelect)
    const targetHoverZ = wantHoverFeedback ? 0.036 : 0
    const targetHoverRotY = wantHoverFeedback ? -0.05 : 0
    const hoverLerp = reducedMotion ? 1 : 1 - Math.exp(-12 * dt)
    hoverFeedbackRef.current.z = THREE.MathUtils.lerp(hoverFeedbackRef.current.z, targetHoverZ, hoverLerp)
    hoverFeedbackRef.current.rotY = THREE.MathUtils.lerp(hoverFeedbackRef.current.rotY, targetHoverRotY, hoverLerp)

    if (caseAssemblyRef.current) {
      caseAssemblyRef.current.position.set(openCenterShift, caseY, caseZ + hoverFeedbackRef.current.z)
      caseAssemblyRef.current.rotation.y = caseRotY + hoverFeedbackRef.current.rotY
    }

    if (discCarrierRef.current) {
      const launch = discLaunchRef?.current
      if (launch?.active) {
        const { origin, dir, lookMat, targetQuat, identityQuat, upVec } = launchScratch.current
        origin.set(DISC_INSPECT_POSITION[0], DISC_INSPECT_POSITION[1], DISC_INSPECT_POSITION[2])
        dir.subVectors(state.camera.position, origin)
        const totalDist = dir.length()
        const travelDist = Math.max(0, totalDist - 0.92)
        if (totalDist > 0.001) dir.divideScalar(totalDist)

        discCarrierRef.current.position
          .copy(origin)
          .addScaledVector(dir, travelDist * launch.approach)

        // Smoothly orient disc plane toward camera during launch & back to neutral on return
        lookMat.lookAt(state.camera.position, origin, upVec)
        targetQuat.setFromRotationMatrix(lookMat)
        discCarrierRef.current.quaternion
          .copy(identityQuat)
          .slerp(targetQuat, launch.orientBlend)
      } else {
        const seatedX = openCenterShift
        const seatedZ = caseZ + DISC_SEATED_Z
        const liftedZ = seatedZ + tLift * 0.26

        discCarrierRef.current.position.set(
          THREE.MathUtils.lerp(seatedX, DISC_INSPECT_POSITION[0], tFlight),
          THREE.MathUtils.lerp(caseY, DISC_INSPECT_POSITION[1], tFlight),
          THREE.MathUtils.lerp(liftedZ, DISC_INSPECT_POSITION[2], tFlight)
        )
        discCarrierRef.current.rotation.set(0, THREE.MathUtils.lerp(caseRotY, 0, tFlight), 0)
      }
    }

    if (rootRef.current) {
      const px =
        enableParallax && !reducedMotion && pointerOffsetRef?.current
          ? pointerOffsetRef.current.x
          : 0
      const py =
        enableParallax && !reducedMotion && pointerOffsetRef?.current
          ? pointerOffsetRef.current.y
          : 0
      const pLerp = reducedMotion ? 1 : 1 - Math.exp(-5.5 * dt)

      rootRef.current.rotation.y = THREE.MathUtils.lerp(
        rootRef.current.rotation.y,
        px * 0.05,
        pLerp
      )
      rootRef.current.rotation.x = THREE.MathUtils.lerp(
        rootRef.current.rotation.x,
        -py * 0.035,
        pLerp
      )
    }
  })

  const handleCasePointerDown = (e) => {
    if (casePointerDown.current.active) return
    casePointerDown.current = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
      active: true,
    }
  }

  const handleCasePointerUp = (e) => {
    if (
      !casePointerDown.current.active ||
      e.pointerId !== casePointerDown.current.pointerId
    ) {
      return
    }
    casePointerDown.current.active = false
    casePointerDown.current.pointerId = null
    const dist = Math.hypot(
      e.clientX - casePointerDown.current.x,
      e.clientY - casePointerDown.current.y
    )
    if (dist >= 6) return

    if (!isInteractive) {
      onSelect?.(edition.id)
      return
    }
    if (!isDiscRemoved) {
      e.stopPropagation()
      onToggleOpen?.()
    }
  }

  const handleCasePointerOver = (e) => {
    if (!((isInteractive && !isOpen) || canClickSelect)) return
    e.stopPropagation()
    setIsCaseHovered(true)
  }

  const handleCasePointerOut = (e) => {
    if (!isCaseHovered) return
    e.stopPropagation()
    setIsCaseHovered(false)
  }

  return (
    <group ref={rootRef} name={`steelbook-${edition.id}`}>
      {/* SteelBook Case Assembly */}
      <group
        ref={caseAssemblyRef}
        onPointerOver={handleCasePointerOver}
        onPointerOut={handleCasePointerOut}
        onPointerDown={handleCasePointerDown}
        onPointerUp={handleCasePointerUp}
      >
        {/* BACK SHELL */}
        <group name="back-shell">
          <mesh
            geometry={geometries.backPlate}
            material={editionMaterials.backMaterials}
            position={[0, 0, BACK_Z_OUTER + BACK_PLATE_THICKNESS / 2]}
            castShadow
            receiveShadow
          />

          <mesh
            geometry={geometries.backRim}
            material={sharedMaterials.steelEdge}
            position={[0, 0, BACK_Z_FLOOR]}
            castShadow
            receiveShadow
          />

          <DiscTray resources={resources} />
        </group>

        {/* SPINE PIVOT (Back-Left Hinge) */}
        <group
          ref={spinePivotRef}
          name="spine-hinge"
          position={[-CASE_WIDTH / 2, 0, BACK_Z_OUTER]}
        >
          <mesh
            geometry={geometries.spineBox}
            material={editionMaterials.spineMaterials}
            position={[-SPINE_THICKNESS / 2, 0, CASE_DEPTH / 2]}
            castShadow
            receiveShadow
          />

          <mesh
            geometry={geometries.spineInnerLiner}
            material={sharedMaterials.spineInnerLiner}
            position={[0.0015, 0, CASE_DEPTH / 2]}
            receiveShadow
          />

          <mesh
            geometry={geometries.spineCrease}
            material={sharedMaterials.spineCrease}
            position={[-SPINE_THICKNESS * 0.25, 0, 0.002]}
          />
          <mesh
            geometry={geometries.spineCrease}
            material={sharedMaterials.spineCrease}
            position={[-SPINE_THICKNESS * 0.25, 0, CASE_DEPTH - 0.002]}
          />

          <mesh
            geometry={geometries.spineCap}
            material={sharedMaterials.spineCap}
            position={[-SPINE_THICKNESS / 2, SPINE_HEIGHT / 2 + 0.003, CASE_DEPTH / 2]}
          />
          <mesh
            geometry={geometries.spineCap}
            material={sharedMaterials.spineCap}
            position={[-SPINE_THICKNESS / 2, -SPINE_HEIGHT / 2 - 0.003, CASE_DEPTH / 2]}
          />

          {/* FRONT COVER PIVOT */}
          <group ref={frontPivotRef} name="front-hinge" position={[0, 0, CASE_DEPTH]}>
            <mesh
              geometry={geometries.frontPlate}
              material={editionMaterials.frontMaterials}
              position={[CASE_WIDTH / 2, 0, -FRONT_PLATE_THICKNESS / 2]}
              castShadow
              receiveShadow
            />

            <mesh
              geometry={geometries.frontRim}
              material={sharedMaterials.steelEdge}
              position={[CASE_WIDTH / 2, 0, -FRONT_PLATE_THICKNESS - FRONT_RIM_HEIGHT + 0.002]}
              castShadow
              receiveShadow
            />

            <mesh
              geometry={geometries.frontInnerStep}
              material={sharedMaterials.innerSteelTrim}
              position={[CASE_WIDTH / 2, 0, -FRONT_PLATE_THICKNESS - 0.01]}
              receiveShadow
            />

            {[-0.36, 0.36].map((yOff, idx) => (
              <mesh
                key={idx}
                geometry={geometries.frontLatchTab}
                material={sharedMaterials.frontLatch}
                position={[
                  CASE_WIDTH - RIM_WALL_WIDTH * 0.95,
                  yOff,
                  -FRONT_PLATE_THICKNESS - 0.012,
                ]}
                castShadow
              />
            ))}
          </group>
        </group>
      </group>

      {/* Single continuous Blu-ray disc carrier */}
      <group ref={discCarrierRef} position={[0, 0, DISC_SEATED_Z]}>
        <BluRayDisc
          resources={resources}
          topTexture={editionTextures.discTopTex}
          isInteractive={isDiscInteractive ?? isInteractive}
          isCaseOpen={isOpen}
          isRemoved={isDiscRemoved}
          isDiscExtractedReady={isDiscExtractedReady}
          discLaunchRef={discLaunchRef}
          discScreenPosRef={discScreenPosRef}
          onToggleRemove={onToggleDisc}
          onPlayDisc={onPlayDisc}
          onHoverChange={onDiscHoverChange}
          onDragStateChange={onDiscDragChange}
          reducedMotion={reducedMotion}
        />
      </group>
    </group>
  )
}
