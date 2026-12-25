import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import {
  DISC_OUTER_RADIUS,
  DISC_THICKNESS,
  DISC_HOVER_OFFSET_Z,
} from './steelbookConstants'

/**
 * Interactive 3D Blu-ray Disc using shared GPU geometries & materials.
 * - Seated in open case: hover lift, click to extract
 * - Extracted: hover tilts toward viewer & reveals centered play icon,
 *   drag (>= 6px) rotates 360 deg with inertia, click (< 6px) plays edit
 */
export default function BluRayDisc({
  resources,
  topTexture,
  isInteractive,
  isCaseOpen,
  isRemoved,
  isDiscExtractedReady = false,
  enableClosedHover = false,
  discLaunchRef,
  discScreenPosRef,
  onToggleRemove,
  onPlayDisc,
  onHoverChange,
  onDragStateChange,
  reducedMotion,
}) {
  const { size } = useThree()
  const hoverLiftRef = useRef()
  const spinGroupRef = useRef()
  const [isHovered, setIsHovered] = useState(false)
  const projVecRef = useRef(new THREE.Vector3())

  const { geometries, materials } = resources

  const dragState = useRef({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
    movedDistance: 0,
    velX: 0,
    velY: 0,
    rotX: 0,
    rotY: 0,
  })

  useEffect(() => {
    const active = isInteractive && (isCaseOpen || isRemoved)
    if (!active) {
      setIsHovered(false)
      onHoverChange?.(false)
      return
    }
    document.body.style.cursor = isHovered
      ? dragState.current.active
        ? 'grabbing'
        : 'pointer'
      : 'auto'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [isHovered, isInteractive, isCaseOpen, isRemoved, onHoverChange])

  useEffect(() => {
    if (!isRemoved) {
      dragState.current.velX = 0
      dragState.current.velY = 0
      dragState.current.rotX = 0
      dragState.current.rotY = 0
      dragState.current.active = false
      onDragStateChange?.(false)
    } else {
      dragState.current.rotX = -0.14
      dragState.current.rotY = 0.22
    }
  }, [isRemoved, onDragStateChange])

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)

    if (hoverLiftRef.current) {
      let targetZ = 0
      let targetTiltX = 0
      let targetTiltY = 0

      if (isInteractive && isHovered) {
        if (!isRemoved && isCaseOpen) {
          targetZ = DISC_HOVER_OFFSET_Z
          targetTiltX = -0.045
        } else if (isRemoved && isDiscExtractedReady) {
          // Subtle physical forward nudge and gentle tilt toward the viewer on hover
          targetZ = 0.055
          targetTiltX = 0.055
          targetTiltY = -0.05
        }
      }

      const lerpSpeed = reducedMotion ? 1 : 1 - Math.exp(-11 * dt)
      hoverLiftRef.current.position.z = THREE.MathUtils.lerp(
        hoverLiftRef.current.position.z,
        targetZ,
        lerpSpeed
      )
      hoverLiftRef.current.rotation.x = THREE.MathUtils.lerp(
        hoverLiftRef.current.rotation.x,
        targetTiltX,
        lerpSpeed
      )
      hoverLiftRef.current.rotation.y = THREE.MathUtils.lerp(
        hoverLiftRef.current.rotation.y,
        targetTiltY,
        lerpSpeed
      )
    }

    if (spinGroupRef.current) {
      const launch = discLaunchRef?.current
      if (launch?.active) {
        const nearestTwoPi = Math.round(dragState.current.rotY / (Math.PI * 2)) * Math.PI * 2
        spinGroupRef.current.rotation.x = THREE.MathUtils.lerp(
          dragState.current.rotX,
          0,
          launch.orientBlend
        )
        spinGroupRef.current.rotation.y = THREE.MathUtils.lerp(
          dragState.current.rotY,
          nearestTwoPi,
          launch.orientBlend
        )
        spinGroupRef.current.rotation.z = launch.spinZ
        dragState.current.velX = 0
        dragState.current.velY = 0
      } else if (isRemoved) {
        if (!dragState.current.active) {
          dragState.current.rotY += dragState.current.velY * dt
          dragState.current.rotX += dragState.current.velX * dt
          const damp = Math.exp(-3.4 * dt)
          dragState.current.velX *= damp
          dragState.current.velY *= damp
        }

        const lerpSpeed = reducedMotion ? 1 : 1 - Math.exp(-14 * dt)
        spinGroupRef.current.rotation.x = THREE.MathUtils.lerp(
          spinGroupRef.current.rotation.x,
          dragState.current.rotX,
          lerpSpeed
        )
        spinGroupRef.current.rotation.y = THREE.MathUtils.lerp(
          spinGroupRef.current.rotation.y,
          dragState.current.rotY,
          lerpSpeed
        )
        spinGroupRef.current.rotation.z = 0
      } else {
        const lerpSpeed = reducedMotion ? 1 : 1 - Math.exp(-10 * dt)
        spinGroupRef.current.rotation.x = THREE.MathUtils.lerp(
          spinGroupRef.current.rotation.x,
          0,
          lerpSpeed
        )
        spinGroupRef.current.rotation.y = THREE.MathUtils.lerp(
          spinGroupRef.current.rotation.y,
          0,
          lerpSpeed
        )
        spinGroupRef.current.rotation.z = 0
      }

      // Project exact 3D disc center to 2D screen coordinates for the play icon / Play Video overlay
      if ((isCaseOpen || isRemoved || enableClosedHover) && isInteractive && discScreenPosRef?.current) {
        const v = projVecRef.current
        spinGroupRef.current.getWorldPosition(v)
        v.project(state.camera)
        const px = (v.x * 0.5 + 0.5) * size.width
        const py = (-v.y * 0.5 + 0.5) * size.height
        discScreenPosRef.current.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`
      }
    }
  })

  const handlePointerOver = (e) => {
    if (!isInteractive || (!isCaseOpen && !isRemoved)) return
    e.stopPropagation()
    setIsHovered(true)
    onHoverChange?.(true)
  }

  const handlePointerOut = (e) => {
    if (!isInteractive) return
    e.stopPropagation()
    setIsHovered(false)
    onHoverChange?.(false)
  }

  const handlePointerDown = (e) => {
    if (!isInteractive || (!isCaseOpen && !isRemoved)) return
    if (dragState.current.active) return
    e.stopPropagation()

    dragState.current.active = true
    dragState.current.pointerId = e.pointerId
    dragState.current.lastX = e.clientX
    dragState.current.lastY = e.clientY
    dragState.current.movedDistance = 0

    if (isRemoved) {
      onDragStateChange?.(true)
      if (e.target?.setPointerCapture) {
        try {
          e.target.setPointerCapture(e.pointerId)
        } catch {
          // Ignore
        }
      }
    }
  }

  const handlePointerMove = (e) => {
    if (!dragState.current.active || e.pointerId !== dragState.current.pointerId) return
    const dx = e.clientX - dragState.current.lastX
    const dy = e.clientY - dragState.current.lastY
    dragState.current.movedDistance += Math.hypot(dx, dy)
    dragState.current.lastX = e.clientX
    dragState.current.lastY = e.clientY

    if (isRemoved) {
      e.stopPropagation()
      const sensitivity = 0.0095
      dragState.current.rotY += dx * sensitivity
      dragState.current.rotX += dy * sensitivity
      dragState.current.velY = THREE.MathUtils.clamp(dx * sensitivity * 24, -10, 10)
      dragState.current.velX = THREE.MathUtils.clamp(dy * sensitivity * 24, -10, 10)
    }
  }

  const finishPointer = (e, checkClick) => {
    if (!dragState.current.active || e.pointerId !== dragState.current.pointerId) return
    e.stopPropagation()
    const moved = dragState.current.movedDistance
    dragState.current.active = false
    dragState.current.pointerId = null
    onDragStateChange?.(false)

    if (e.target?.releasePointerCapture) {
      try {
        e.target.releasePointerCapture(e.pointerId)
      } catch {
        // Ignore
      }
    }

    if (checkClick && moved < 6) {
      if (isRemoved) {
        if (isDiscExtractedReady) {
          onPlayDisc?.()
        }
      } else {
        onToggleRemove?.()
      }
    }
  }

  return (
    <group
      ref={hoverLiftRef}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, true)}
      onPointerCancel={(e) => finishPointer(e, false)}
    >
      <group ref={spinGroupRef}>
        {/* Invisible raycast stabilizer above center hole & spindle hub (z=0.03 clears trayChamferRing at 0.017) */}
        {(isCaseOpen || isRemoved) && isInteractive && (
          <mesh position={[0, 0, 0.03]}>
            <circleGeometry args={[DISC_OUTER_RADIUS, 32]} />
            <meshBasicMaterial
              transparent
              opacity={0}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}

        {/* Crystal-clear transparent polycarbonate inner clamping ring */}
        <mesh geometry={geometries.discClearHub} material={materials.discClearHub} />

        {/* Subtle physical stacking ridge inside clear hub */}
        <mesh
          geometry={geometries.discStackingRing}
          material={materials.discStackingRing}
          position={[0, 0, DISC_THICKNESS / 2]}
        />

        {/* Thin reflective silver-polycarbonate outer disc rim */}
        <mesh
          geometry={geometries.discOuterRim}
          material={materials.discOuterRim}
          castShadow
          receiveShadow
        />

        {/* Narrow mirror silver hub ring on top & underside */}
        <mesh
          geometry={geometries.discMirrorTop}
          material={materials.discMirror}
          position={[0, 0, DISC_THICKNESS / 2 + 0.0005]}
          receiveShadow
        />

        <mesh
          geometry={geometries.discMirrorBottom}
          material={materials.discMirror}
          position={[0, 0, -(DISC_THICKNESS / 2 + 0.0005)]}
          receiveShadow
        />

        {/* Project-specific printed artwork upper label (low-glare matte ink, zero grey haze) */}
        <mesh
          geometry={geometries.discTopArt}
          position={[0, 0, DISC_THICKNESS / 2 + 0.0008]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            map={topTexture || null}
            roughness={0.72}
            metalness={0}
            clearcoat={0}
            specularIntensity={0.15}
            envMapIntensity={0.18}
          />
        </mesh>

        {/* Controlled reflective silver optical underside */}
        <mesh
          geometry={geometries.discUnderside}
          material={materials.discUnderside}
          position={[0, 0, -(DISC_THICKNESS / 2 + 0.0008)]}
          castShadow
          receiveShadow
        />
      </group>
    </group>
  )
}
