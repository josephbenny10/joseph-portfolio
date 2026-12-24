import { useEffect, useState } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'

/**
 * Subtle monochromatic vintage print grain, micro-dust imperfections,
 * viewfinder corner marks, and section-specific halftone cloud backdrops
 * reusing /assets/images/vintage-print-bg.webp across /portfolio-preview.
 */
const FILM_DUST_DATA_URI = `url("data:image/svg+xml,%3Csvg viewBox='0 0 260 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)' opacity='0.5'/%3E%3Ccircle cx='34' cy='58' r='0.65' fill='%23F1E9DA' opacity='0.34'/%3E%3Ccircle cx='178' cy='24' r='0.5' fill='%23AAA397' opacity='0.28'/%3E%3Ccircle cx='96' cy='142' r='0.75' fill='%23F1E9DA' opacity='0.24'/%3E%3Ccircle cx='216' cy='188' r='0.55' fill='%23AAA397' opacity='0.3'/%3E%3Ccircle cx='52' cy='214' r='0.45' fill='%23F1E9DA' opacity='0.24'/%3E%3C/svg%3E")`

const TEXTURE_SRC = '/assets/images/vintage-print-bg.webp'

function useDesktopParallaxEnabled(reducedMotion, isLowTier) {
  const [isFinePointer, setIsFinePointer] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    setIsFinePointer(mq.matches)
    const onChange = (e) => setIsFinePointer(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return isFinePointer && !reducedMotion && !isLowTier
}

function ScrollParallaxTrack({ targetRef, maxOffset = 12, children }) {
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ['start end', 'end start'],
  })
  const y = useTransform(scrollYProgress, [0, 1], [-maxOffset, maxOffset])

  return (
    <motion.div
      style={{ y }}
      className="absolute -inset-x-2 -inset-y-4 will-change-transform"
    >
      {children}
    </motion.div>
  )
}

function TextureContent({ variant }) {
  if (variant === 'about') {
    const mask =
      'radial-gradient(ellipse 64% 74% at 6% 42%, black 0%, rgba(0,0,0,0.82) 42%, rgba(0,0,0,0.25) 72%, transparent 96%)'
    return (
      <div
        className="absolute inset-0 opacity-[0.24]"
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      >
        <img
          src={TEXTURE_SRC}
          alt=""
          loading="lazy"
          decoding="async"
          style={{
            objectPosition: '0% 68%',
            transform: 'scale(1.06) scaleY(-1)',
          }}
          className="h-full w-full object-cover select-none"
        />
      </div>
    )
  }

  if (variant === 'services') {
    const upperRightMask =
      'radial-gradient(ellipse 72% 62% at 88% 20%, black 0%, rgba(0,0,0,0.72) 40%, rgba(0,0,0,0.18) 70%, transparent 96%)'
    const ambientGrainMask =
      'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)'

    return (
      <>
        {/* Faint distressed grain & halftone streaks spanning section cleanly */}
        <div
          className="absolute inset-0 opacity-[0.09]"
          style={{ maskImage: ambientGrainMask, WebkitMaskImage: ambientGrainMask }}
        >
          <img
            src={TEXTURE_SRC}
            alt=""
            loading="lazy"
            decoding="async"
            style={{
              objectPosition: '18% 24%',
              transform: 'scale(1.22)',
            }}
            className="h-full w-full object-cover select-none"
          />
        </div>

        {/* Halftone clouds positioned towards the upper-right edge */}
        <div
          className="absolute inset-0 opacity-[0.18]"
          style={{ maskImage: upperRightMask, WebkitMaskImage: upperRightMask }}
        >
          <img
            src={TEXTURE_SRC}
            alt=""
            loading="lazy"
            decoding="async"
            style={{
              objectPosition: '0% 100%',
              transform: 'scale(1.14) scale(-1, -1)',
            }}
            className="h-full w-full object-cover select-none"
          />
        </div>
      </>
    )
  }

  // 'contact': Slightly stronger vintage texture with clouds emerging from both bottom corners,
  // seamlessly continuing through the footer.
  const bottomLeftMask =
    'radial-gradient(ellipse 62% 64% at 8% 92%, black 0%, rgba(0,0,0,0.82) 42%, rgba(0,0,0,0.24) 72%, transparent 96%)'
  const bottomRightMask =
    'radial-gradient(ellipse 60% 60% at 92% 90%, black 0%, rgba(0,0,0,0.78) 40%, rgba(0,0,0,0.22) 70%, transparent 95%)'

  return (
    <>
      <div
        className="absolute inset-0 opacity-[0.28]"
        style={{ maskImage: bottomLeftMask, WebkitMaskImage: bottomLeftMask }}
      >
        <img
          src={TEXTURE_SRC}
          alt=""
          loading="lazy"
          decoding="async"
          style={{
            objectPosition: '0% 100%',
            transform: 'scale(1.06)',
          }}
          className="h-full w-full object-cover select-none"
        />
      </div>

      <div
        className="absolute inset-0 opacity-[0.26]"
        style={{ maskImage: bottomRightMask, WebkitMaskImage: bottomRightMask }}
      >
        <img
          src={TEXTURE_SRC}
          alt=""
          loading="lazy"
          decoding="async"
          style={{
            objectPosition: '4% 94%',
            transform: 'scale(1.16) scaleX(-1)',
          }}
          className="h-full w-full object-cover select-none"
        />
      </div>
    </>
  )
}

/**
 * Section-specific feathered halftone backdrop reusing vintage-print-bg.webp
 * with restrained scroll-based parallax (±12px) on fine-pointer desktop devices
 * and zero decorative motion on touch devices or prefers-reduced-motion.
 */
export function VintageSectionBackdrop({
  variant = 'about',
  sectionRef,
  reducedMotion = false,
  isLowTier = false,
  hidden = false,
}) {
  const enableParallax = useDesktopParallaxEnabled(reducedMotion, isLowTier)

  if (hidden) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {enableParallax && sectionRef ? (
        <ScrollParallaxTrack targetRef={sectionRef} maxOffset={12}>
          <TextureContent variant={variant} />
        </ScrollParallaxTrack>
      ) : (
        <div className="absolute -inset-x-2 -inset-y-4">
          <TextureContent variant={variant} />
        </div>
      )}
    </div>
  )
}

export function FilmAtmosphere({ reduced = false, visible = true }) {
  if (reduced) return null
  return (
    <div
      aria-hidden="true"
      style={{ backgroundImage: FILM_DUST_DATA_URI }}
      className={`pointer-events-none fixed inset-0 z-10 mix-blend-screen transition-opacity duration-500 ${
        visible ? 'opacity-[0.042]' : 'opacity-0'
      }`}
    />
  )
}

export function ViewfinderCorners({ size = 'md', className = '' }) {
  const dim = size === 'sm' ? 'h-2 w-2' : 'h-3 w-3 sm:h-4 sm:w-4'
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`}>
      <span className={`absolute top-0 left-0 border-t border-l border-[#F1E9DA]/45 ${dim}`} />
      <span className={`absolute top-0 right-0 border-t border-r border-[#F1E9DA]/45 ${dim}`} />
      <span className={`absolute bottom-0 left-0 border-b border-l border-[#F1E9DA]/45 ${dim}`} />
      <span className={`absolute bottom-0 right-0 border-b border-r border-[#F1E9DA]/45 ${dim}`} />
    </div>
  )
}

export function ViewfinderLogo() {
  return (
    <span className="relative inline-flex items-center px-2.5 py-1">
      <ViewfinderCorners size="sm" />
      <span className="font-wosker text-xl sm:text-2xl uppercase leading-none tracking-tight text-[#F1E9DA]">
        SEPH
      </span>
      <span
        className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-[#F1E9DA]"
        aria-hidden="true"
      />
    </span>
  )
}
