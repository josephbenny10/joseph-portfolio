import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { PALETTE } from './steelbookConstants'
import { QUALITY_PRESETS } from './performanceTier'

/**
 * Controlled dark-studio product photography rig:
 * - Preserves #080808 near-black background
 * - Adapts shadow map resolution, environment resolution, and contact shadows
 *   to hardware capability while keeping full visual fidelity on capable devices.
 */
export default function StudioEnvironment({
  isDiscRemoved,
  qualityConfig = QUALITY_PRESETS.high,
  transparentBackground = false,
}) {
  const {
    shadows = true,
    shadowMapSize = 1024,
    envResolution = 256,
    contactShadows = true,
    contactShadowResolution = 512,
  } = qualityConfig

  return (
    <>
      {!transparentBackground && (
        <color attach="background" args={[PALETTE.background]} />
      )}

      <ambientLight intensity={0.42} color="#eef1f7" />

      {/* Main directional studio key softbox */}
      <directionalLight
        position={[3.4, 4.2, 5.2]}
        intensity={2.45}
        color="#fffaf2"
        castShadow={shadows}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
        shadow-camera-left={-4.2}
        shadow-camera-right={4.2}
        shadow-camera-top={2.8}
        shadow-camera-bottom={-2.8}
        shadow-bias={-0.0004}
      />

      {/* Front-left cool soft fill */}
      <directionalLight position={[-3.8, 1.5, 3.8]} intensity={1.15} color="#dde8fb" />

      {/* Gentle low front bounce */}
      <directionalLight position={[0, -2.5, 3.6]} intensity={0.48} color="#d6dce8" />

      {/* Silhouette-defining rear & side rim lights */}
      <spotLight
        position={[-3.8, 3.0, -3.5]}
        angle={0.62}
        penumbra={0.85}
        intensity={3.4}
        color="#f2f6ff"
      />
      <spotLight
        position={[3.8, -1.2, -3.4]}
        angle={0.65}
        penumbra={0.88}
        intensity={2.6}
        color="#fff5eb"
      />
      <directionalLight position={[0, 1.2, -4.5]} intensity={1.35} color="#e5ecf8" />

      {isDiscRemoved && (
        <pointLight position={[1.5, 1.2, 2.8]} intensity={1.4} distance={7} color="#fffbf5" />
      )}

      {/* Large rectangular studio softboxes */}
      <Environment resolution={envResolution} frames={1}>
        <group>
          <Lightformer
            form="rect"
            intensity={0.46}
            color="#353b47"
            scale={[28, 28, 1]}
            position={[0, 0, -12]}
          />
          <Lightformer
            form="rect"
            intensity={0.38}
            color="#2f343f"
            scale={[28, 28, 1]}
            position={[0, 0, 12]}
            rotation={[0, Math.PI, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.4}
            color="#313742"
            scale={[28, 28, 1]}
            position={[-12, 0, 0]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.4}
            color="#353a44"
            scale={[28, 28, 1]}
            position={[12, 0, 0]}
            rotation={[0, -Math.PI / 2, 0]}
          />

          <Lightformer
            form="rect"
            intensity={3.2}
            color="#f8f6f2"
            scale={[11, 3.6, 1]}
            position={[0, 5.2, 1.6]}
            rotation={[Math.PI / 2.25, 0, 0]}
          />

          <Lightformer
            form="rect"
            intensity={2.9}
            color="#edf3ff"
            scale={[2.6, 9.5, 1]}
            position={[-5.4, 0.4, 2.4]}
            rotation={[0, Math.PI / 2.3, 0]}
          />

          <Lightformer
            form="rect"
            intensity={2.4}
            color="#fff7ee"
            scale={[2.2, 9.0, 1]}
            position={[5.2, 0.2, 2.2]}
            rotation={[0, -Math.PI / 2.3, 0]}
          />

          <Lightformer
            form="rect"
            intensity={1.65}
            color="#f2f4f8"
            scale={[8.5, 2.6, 1]}
            position={[0.6, 2.6, 6.2]}
            rotation={[0.35, Math.PI, 0]}
          />

          <Lightformer
            form="rect"
            intensity={2.1}
            color="#e3ecfa"
            scale={[9.5, 2.2, 1]}
            position={[0, 2.4, -5.8]}
          />

          <Lightformer
            form="rect"
            intensity={0.48}
            color="#363b45"
            scale={[14, 14, 1]}
            position={[0, -5.0, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </group>
      </Environment>

      {/* Grounded contact shadow (disabled automatically on low tier) */}
      {contactShadows && (
        <ContactShadows
          position={[0, -0.98, 0]}
          opacity={0.44}
          scale={9.6}
          blur={2.4}
          far={3.2}
          resolution={contactShadowResolution}
          color="#000000"
        />
      )}
    </>
  )
}
