import { useRef } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { services } from '../../data/portfolioData'
import { VintageSectionBackdrop } from './FilmAtmosphere'

/**
 * Custom warm-ivory editing symbols with functional hover animations:
 * 01 Film Frames | 02 Timeline Cuts | 03 Playback Controls
 */
function ServiceSymbol({ index }) {
  if (index === 0) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F1E9DA] transition-colors duration-200 group-hover:text-[#FFF8EB]" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="3" y="5" width="18" height="14" />
        <g className="transition-transform duration-200 ease-out group-hover:translate-x-1 motion-reduce:transform-none">
          <line x1="8" y1="5" x2="8" y2="19" />
          <line x1="16" y1="5" x2="16" y2="19" />
        </g>
        <circle cx="5.5" cy="9" r="0.7" fill="currentColor" stroke="none" />
        <circle cx="5.5" cy="15" r="0.7" fill="currentColor" stroke="none" />
        <circle cx="18.5" cy="9" r="0.7" fill="currentColor" stroke="none" />
        <circle cx="18.5" cy="15" r="0.7" fill="currentColor" stroke="none" />
      </svg>
    )
  }

  if (index === 1) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F1E9DA] transition-colors duration-200 group-hover:text-[#FFF8EB]" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect
          x="3"
          y="7"
          width="7"
          height="10"
          className="transition-transform duration-200 ease-out group-hover:-translate-x-0.5 motion-reduce:transform-none"
        />
        <rect
          x="14"
          y="7"
          width="7"
          height="10"
          className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transform-none"
        />
        <line
          x1="12"
          y1="3"
          x2="12"
          y2="21"
          className="origin-center transition-transform duration-200 ease-out group-hover:scale-y-110 motion-reduce:transform-none"
        />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#F1E9DA] transition-colors duration-200 group-hover:text-[#FFF8EB]" fill="none">
      <polygon
        points="6,5 16,12 6,19"
        fill="currentColor"
        className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transform-none"
      />
      <rect
        x="18"
        y="6"
        width="2"
        height="12"
        fill="currentColor"
        className="opacity-75 transition-opacity duration-200 group-hover:opacity-100"
      />
    </svg>
  )
}

function ServicePanel({ service, index, reducedMotion }) {
  const cardRef = useRef(null)
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)

  const smoothX = useSpring(mouseX, { damping: 24, stiffness: 220, mass: 0.4 })
  const smoothY = useSpring(mouseY, { damping: 24, stiffness: 220, mass: 0.4 })

  const rotateX = useTransform(smoothY, [-0.5, 0.5], reducedMotion ? [0, 0] : [1.8, -1.8])
  const rotateY = useTransform(smoothX, [-0.5, 0.5], reducedMotion ? [0, 0] : [-1.8, 1.8])

  const handleMouseMove = (e) => {
    if (reducedMotion || !cardRef.current) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const rect = cardRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    mouseX.set(Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5)))
    mouseY.set(Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5)))
  }

  const handleMouseLeave = () => {
    mouseX.set(0)
    mouseY.set(0)
  }

  return (
    <div style={{ perspective: 900 }} className="h-full">
      <motion.article
        ref={cardRef}
        initial={reducedMotion ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.05 }}
        transition={{
          duration: 0.6,
          delay: reducedMotion ? 0 : index * 0.07,
          ease: [0.16, 1, 0.3, 1],
        }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={reducedMotion ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="group flex h-full flex-col justify-between gap-5 rounded-none border border-[#393632] bg-[#141210]/82 p-6 transition-[border-color,transform] duration-200 hover:-translate-y-1 hover:border-[#AAA397] motion-reduce:transform-none sm:p-7"
      >
        <div className="flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center border border-[#393632] bg-[#100F0D]">
            <ServiceSymbol index={index} />
          </div>
          <span className="font-plex text-xs tracking-[0.12em] text-[#AAA397] transition-colors duration-200 group-hover:text-[#FFF8EB]">
            {service.number}
          </span>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-archivo text-xl uppercase leading-tight tracking-[-0.02em] text-[#F1E9DA] transition-colors duration-200 group-hover:text-[#FFF8EB] sm:text-2xl">
            {service.title}
          </h3>
          <p className="font-manrope text-[15px] leading-[1.6] text-[#AAA397] sm:text-base">
            {service.description}
          </p>
        </div>
      </motion.article>
    </div>
  )
}

/**
 * Three-column Services section using Archivo Black headings, Manrope body,
 * compact card heights, and subtle #393632 borders.
 */
export default function PortfolioServices({
  reducedMotion = false,
  isLowTier = false,
  texturesHidden = false,
}) {
  const sectionRef = useRef(null)

  return (
    <section
      id="services"
      ref={sectionRef}
      className="relative w-full overflow-hidden"
    >
      <VintageSectionBackdrop
        variant="services"
        sectionRef={sectionRef}
        reducedMotion={reducedMotion}
        isLowTier={isLowTier}
        hidden={texturesHidden}
      />

      <div className="relative z-[1] mx-auto w-full max-w-[1600px] border-t border-[#393632] px-5 py-12 sm:px-8 md:py-20 lg:px-12 lg:py-24">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="mb-7 grid grid-cols-4 items-end gap-x-5 gap-y-4 sm:mb-9 md:grid-cols-6 md:gap-x-6 lg:mb-10 lg:grid-cols-12 lg:gap-x-8"
        >
          <div className="col-span-4 space-y-3 md:col-span-4 lg:col-span-7">
            <span className="block font-plex text-xs uppercase tracking-[0.12em] text-[#AAA397]">
              02 / Services
            </span>
            <h2 className="font-archivo text-[clamp(40px,5vw,88px)] uppercase leading-[0.95] tracking-[-0.04em] text-[#F1E9DA]">
              Services<span className="text-[#AAA397]">.</span>
            </h2>
          </div>

          <p className="col-span-4 font-manrope text-[15px] leading-[1.6] text-[#AAA397] md:col-span-2 lg:col-span-5 lg:justify-self-end lg:max-w-md sm:text-base">
            Focused editing and post-production for creators, channels, and independent film projects.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-7">
          {services.map((service, index) => (
            <ServicePanel
              key={service.number}
              service={service}
              index={index}
              reducedMotion={reducedMotion}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
