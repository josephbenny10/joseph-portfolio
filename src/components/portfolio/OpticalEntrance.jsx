import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

/**
 * Fullscreen #100F0D optical blur-to-focus entrance for the Wosker Demo SEPH wordmark.
 * Coordinates exit strictly with real asset & WebGL stage readiness (zero artificial delays).
 */
export default function OpticalEntrance({ isReady, reducedMotion, onComplete }) {
  const overlayRef = useRef(null)
  const wordmarkRef = useRef(null)
  const [focusDone, setFocusDone] = useState(false)
  const exitedRef = useRef(false)

  useEffect(() => {
    const wordmark = wordmarkRef.current
    if (!wordmark) return

    if (reducedMotion) {
      gsap.set(wordmark, { opacity: 1, filter: 'blur(0px)', scale: 1 })
      setFocusDone(true)
      return
    }

    const tween = gsap.fromTo(
      wordmark,
      { opacity: 0, filter: 'blur(18px)', scale: 1.05 },
      {
        opacity: 1,
        filter: 'blur(0px)',
        scale: 1,
        duration: 0.78,
        ease: 'power3.out',
        onComplete: () => setFocusDone(true),
      }
    )

    return () => tween.kill()
  }, [reducedMotion])

  useEffect(() => {
    if (!focusDone || !isReady || exitedRef.current) return
    exitedRef.current = true

    const overlay = overlayRef.current
    if (!overlay || reducedMotion) {
      onComplete?.()
      return
    }

    const tween = gsap.to(overlay, {
      opacity: 0,
      duration: 0.55,
      ease: 'power2.inOut',
      onComplete: () => onComplete?.(),
    })

    return () => tween.kill()
  }, [focusDone, isReady, reducedMotion, onComplete])

  return (
    <div
      ref={overlayRef}
      aria-label="SEPH loading entrance"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#100F0D] px-6 select-none"
    >
      {/* Subtle monochrome vintage print edge vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-44 bg-gradient-to-r from-[#393632]/30 via-[#393632]/8 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-24 sm:w-44 bg-gradient-to-l from-[#393632]/30 via-[#393632]/8 to-transparent"
      />

      <div
        ref={wordmarkRef}
        style={{ opacity: reducedMotion ? 1 : 0 }}
        className="relative flex max-w-full items-baseline justify-center gap-1.5 will-change-[transform,filter,opacity]"
      >
        <span className="font-wosker text-[clamp(4rem,17vw,10rem)] uppercase leading-none tracking-[-0.02em] text-[#F1E9DA]">
          SEPH
        </span>
        <span
          className="inline-block h-2 w-2 sm:h-3 sm:w-3 shrink-0 rounded-full bg-[#AAA397]"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
