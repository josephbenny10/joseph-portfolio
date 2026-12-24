import { useMemo } from 'react'
import { TRAY_WELL_Z, BACK_Z_FLOOR, DISC_SEATED_Z } from './steelbookConstants'

/**
 * Molded charcoal polycarbonate inner disc tray using shared GPU geometries and materials.
 */
export default function DiscTray({ resources }) {
  const { geometries, materials, trayDimensions } = resources
  const { trayW, trayH } = trayDimensions

  const prongAngles = useMemo(
    () => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2),
    []
  )

  return (
    <group name="disc-tray">
      {/* Recessed matte bead-blasted polymer disc well floor */}
      <mesh
        geometry={geometries.trayFloor}
        material={materials.trayFloor}
        position={[0, 0, BACK_Z_FLOOR]}
        receiveShadow
      />

      {/* Soft contact shadow / AO inside disc well & around central hub */}
      <mesh
        geometry={geometries.trayWellAOPlane}
        material={materials.trayWellAO}
        position={[0, 0, TRAY_WELL_Z + 0.002]}
      />

      {/* Satin-molded upper tray surround with 4 thumb-release lobes */}
      <mesh
        geometry={geometries.trayWall}
        material={materials.traySatin}
        position={[0, 0, TRAY_WELL_Z]}
        castShadow
        receiveShadow
      />

      {/* Dark physical recess seam where molded tray meets the steel outer lip */}
      <mesh
        geometry={geometries.traySeamShadow}
        material={materials.traySeam}
        position={[0, 0, TRAY_WELL_Z + 0.041]}
      />

      {/* Raised circular well collar catching crisp specular edge light */}
      <mesh
        geometry={geometries.trayCollar}
        material={materials.trayCollar}
        position={[0, 0, TRAY_WELL_Z + 0.045]}
        receiveShadow
      />

      {/* Inner molded disc seating ledge & concentric structural ring */}
      <mesh
        geometry={geometries.traySeatRing}
        material={materials.trayLedge}
        position={[0, 0, TRAY_WELL_Z + 0.004]}
        receiveShadow
      />

      <mesh
        geometry={geometries.trayOuterRing}
        material={materials.trayOuterRing}
        position={[0, 0, TRAY_WELL_Z + 0.0025]}
        receiveShadow
      />

      {/* Structural corner molded ribs (top & bottom) */}
      {[-1, 1].map((ySign) => (
        <group key={ySign} position={[0, ySign * (trayH * 0.445), TRAY_WELL_Z + 0.046]}>
          <mesh
            geometry={geometries.trayCornerRib}
            material={materials.trayRib}
            position={[-trayW * 0.28, 0, 0]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geometries.trayCornerRib}
            material={materials.trayRib}
            position={[trayW * 0.28, 0, 0]}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      {/* Right-edge molded snap-latch tabs */}
      {[-0.36, 0.36].map((yOff, idx) => (
        <mesh
          key={idx}
          geometry={geometries.trayLatchTab}
          material={materials.trayLatch}
          position={[trayW * 0.472, yOff, TRAY_WELL_Z + 0.048]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Precision 8-petal rosette center spindle hub */}
      <group position={[0, 0, DISC_SEATED_Z + 0.001]}>
        <mesh
          geometry={geometries.trayHubBase}
          material={materials.trayHubBase}
          castShadow
          receiveShadow
        />

        <mesh
          geometry={geometries.trayCenterCap}
          material={materials.trayCenterCap}
          position={[0, 0, 0.005]}
          castShadow
        />

        <mesh
          geometry={geometries.trayChamferRing}
          material={materials.trayChamfer}
          position={[0, 0, 0.016]}
        />

        {prongAngles.map((angle, idx) => (
          <mesh
            key={idx}
            geometry={geometries.trayProng}
            material={materials.trayProng}
            position={[Math.cos(angle) * 0.056, Math.sin(angle) * 0.056, 0.007]}
            rotation={[0, 0, angle]}
            castShadow
          />
        ))}
      </group>
    </group>
  )
}
