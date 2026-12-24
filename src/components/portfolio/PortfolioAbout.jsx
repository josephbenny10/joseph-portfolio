import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { ViewfinderCorners, VintageSectionBackdrop } from './FilmAtmosphere'

/**
 * Editorial About section aligned to the shared 12 / 6 / 4 column grid.
 * Integrates storytelling, rhythm, and emotion naturally into Joseph Benny's bio
 * without numbered slogans, redundant metadata, or excessive vertical whitespace.
 */
export default function PortfolioAbout({
  reducedMotion = false,
  isLowTier = false,
  texturesHidden = false,
}) {
  const sectionRef = useRef(null)

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  })

  const stillY = useTransform(scrollYProgress, [0, 1], reducedMotion ? [0, 0] : [14, -14])

  return (
    <section
      id="about"
      ref={sectionRef}
      className="relative w-full overflow-hidden"
    >
      <VintageSectionBackdrop
        variant="about"
        sectionRef={sectionRef}
        reducedMotion={reducedMotion}
        isLowTier={isLowTier}
        hidden={texturesHidden}
      />

      <div className="relative z-[1] mx-auto w-full max-w-[1600px] border-t border-[#393632] px-5 py-12 sm:px-8 md:py-20 lg:px-12 lg:py-24">
        {/* Section Label & Heading */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="mb-7 space-y-3 sm:mb-9 lg:mb-10"
        >
          <span className="block font-plex text-xs uppercase tracking-[0.12em] text-[#AAA397]">
            01 / About
          </span>
          <h2 className="font-archivo text-[clamp(40px,5vw,88px)] uppercase leading-[0.95] tracking-[-0.04em] text-[#F1E9DA]">
            About Me<span className="text-[#AAA397]">.</span>
          </h2>
        </motion.div>

        {/* Balanced 12 / 6 / 4 Grid: Image top aligned with text column */}
        <div className="grid grid-cols-4 items-start gap-x-5 gap-y-8 md:grid-cols-6 md:gap-x-6 lg:grid-cols-12 lg:gap-x-8">
          {/* Left: Widescreen Cinematic Still */}
          <motion.div
            style={{ y: stillY }}
            className="col-span-4 md:col-span-3 lg:col-span-6 will-change-transform"
          >
            <div className="group relative aspect-video w-full overflow-hidden border border-[#393632] bg-[#100F0D]">
              <img
                src="/assets/images/KOH.jpg"
                alt="Kingdom of Heaven cinematic frame edited by Joseph Benny"
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#100F0D]/40 via-transparent to-[#F1E9DA]/5"
              />
              <ViewfinderCorners size="md" className="m-3" />
            </div>
          </motion.div>

          {/* Right: Concise Personal Introduction */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.65, delay: reducedMotion ? 0 : 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="col-span-4 space-y-4 font-manrope md:col-span-3 lg:col-span-6 lg:pl-4"
          >
            <p className="max-w-[62ch] text-lg font-medium leading-[1.55] text-[#F1E9DA] sm:text-[19px]">
              I&apos;m Joseph Benny, a video editor and cinephile based in Kerala, India. I shape stories through rhythm, emotion, and the art of editing.
            </p>

            <p className="max-w-[62ch] text-base leading-[1.6] text-[#AAA397] sm:text-[17px]">
              Working across film edits, scene studies, and short-form reels shared on Instagram, I focus on finding the exact pulse between movement, sound, and timing so every sequence carries its own atmosphere.
            </p>

            <p className="max-w-[62ch] text-base leading-[1.6] text-[#AAA397] sm:text-[17px]">
              Using DaVinci Resolve as my primary cutting room for pacing, audio sync, and color grading, I look closely at how a single cut can shift a scene&apos;s emotional weight.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
