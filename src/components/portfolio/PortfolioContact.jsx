import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUp, ArrowUpRight } from 'lucide-react'
import { profile } from '../../data/portfolioData'
import Magnetic from '../Magnetic'
import { VintageSectionBackdrop } from './FilmAtmosphere'

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Balanced two-column Contact section aligned to the 12 / 6 / 4 grid:
 * Left: GET IN TOUCH. + single availability indicator + direct email/Instagram
 * Right: Readable Manrope-labeled underline form powered by Web3Forms
 */
export default function PortfolioContact({
  reducedMotion = false,
  isLowTier = false,
  texturesHidden = false,
}) {
  const sectionRef = useRef(null)
  const inFlightRef = useRef(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    projectType: '',
    message: '',
    botcheck: false,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [statusNotice, setStatusNotice] = useState({ type: '', text: '' })

  const handleChange = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    if (statusNotice.text) setStatusNotice({ type: '', text: '' })
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (inFlightRef.current || isSubmitting) return

    // Silently drop automated honeypot submissions
    if (formData.botcheck) return

    const name = formData.name.trim()
    const email = formData.email.trim()
    const projectType = formData.projectType.trim()
    const message = formData.message.trim()

    if (!name || !email || !message) {
      setStatusNotice({
        type: 'error',
        text: 'Please fill in your name, email, and message before sending.',
      })
      return
    }

    if (!EMAIL_PATTERN.test(email)) {
      setStatusNotice({
        type: 'error',
        text: 'Please enter a valid email address.',
      })
      return
    }

    const accessKey = (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY || '').trim()
    if (!accessKey) {
      setStatusNotice({
        type: 'error',
        text: 'Contact form is not configured yet. Please add your Web3Forms access key.',
      })
      return
    }

    inFlightRef.current = true
    setIsSubmitting(true)
    setStatusNotice({ type: '', text: '' })

    try {
      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: accessKey,
          subject: `[SEPH Inquiry] ${projectType || 'Editing Project'} — ${name}`,
          from_name: name,
          name,
          email,
          project_type: projectType || 'Not specified',
          message,
          botcheck: false,
        }),
      })

      const result = await response.json().catch(() => null)

      if (!response.ok || !result?.success) {
        setStatusNotice({
          type: 'error',
          text: result?.message || 'Unable to send your message right now. Please try again.',
        })
        return
      }

      setFormData({
        name: '',
        email: '',
        projectType: '',
        message: '',
        botcheck: false,
      })
      setStatusNotice({
        type: 'success',
        text: 'Message sent. I will get back to you soon.',
      })
    } catch {
      setStatusNotice({
        type: 'error',
        text: 'Network error while sending your message. Please try again.',
      })
    } finally {
      inFlightRef.current = false
      setIsSubmitting(false)
    }
  }

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }

  const labelClass = 'block font-manrope text-[13px] font-medium text-[#F1E9DA]/85 mb-1.5'
  const inputClass =
    'w-full rounded-none border-b border-[#393632] bg-transparent py-2.5 font-manrope text-base text-[#F1E9DA] placeholder:text-[#AAA397]/65 focus:border-[#F1E9DA] focus:outline-none transition-colors duration-200'

  return (
    <section
      id="contact"
      ref={sectionRef}
      className="relative w-full overflow-hidden"
    >
      <VintageSectionBackdrop
        variant="contact"
        sectionRef={sectionRef}
        reducedMotion={reducedMotion}
        isLowTier={isLowTier}
        hidden={texturesHidden}
      />

      <div className="relative z-[1] mx-auto w-full max-w-[1600px] border-t border-[#393632] px-5 pt-12 pb-10 sm:px-8 md:pt-20 md:pb-12 lg:px-12 lg:pt-24 lg:pb-14">
        <div className="grid grid-cols-4 items-start gap-x-5 gap-y-10 md:grid-cols-6 md:gap-x-6 lg:grid-cols-12 lg:gap-x-8">
        {/* Left Column: Heading & Availability */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="col-span-4 space-y-5 md:col-span-3 lg:col-span-5"
        >
          <span className="block font-plex text-xs uppercase tracking-[0.12em] text-[#AAA397]">
            03 / Contact
          </span>

          <h2 className="font-archivo text-[clamp(40px,5vw,88px)] uppercase leading-[0.95] tracking-[-0.04em] text-[#F1E9DA]">
            Get In Touch<span className="text-[#AAA397]">.</span>
          </h2>

          <p className="max-w-md font-manrope text-base leading-[1.6] text-[#AAA397] sm:text-[17px]">
            Open for film edits, scene studies, and short-form reel collaborations. Send a brief below or reach out directly.
          </p>

          {/* Single Availability Indicator */}
          <div className="flex items-center gap-2.5 pt-1 font-manrope text-sm font-medium text-[#F1E9DA]">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#F1E9DA]" aria-hidden="true" />
            <span>{profile.availability}</span>
          </div>
        </motion.div>

        {/* Right Column: Clean Readable Underline Form */}
        <motion.form
          onSubmit={handleSubmit}
          noValidate
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.65, delay: reducedMotion ? 0 : 0.07, ease: [0.16, 1, 0.3, 1] }}
          className="col-span-4 space-y-5 md:col-span-3 lg:col-span-7"
        >
          {/* Honeypot spam protection */}
          <input
            type="checkbox"
            name="botcheck"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            checked={formData.botcheck}
            onChange={handleChange('botcheck')}
            className="hidden"
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-name" className={labelClass}>
                Name
              </label>
              <input
                id="contact-name"
                name="name"
                type="text"
                required
                placeholder="Your name"
                value={formData.name}
                onChange={handleChange('name')}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="contact-email" className={labelClass}>
                Email
              </label>
              <input
                id="contact-email"
                name="email"
                type="email"
                required
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange('email')}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-project" className={labelClass}>
              Project type
            </label>
            <input
              id="contact-project"
              name="project_type"
              type="text"
              placeholder="Film edit, cinematic reel, or video editing"
              value={formData.projectType}
              onChange={handleChange('projectType')}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="contact-message" className={labelClass}>
              Message
            </label>
            <textarea
              id="contact-message"
              name="message"
              rows={3}
              required
              maxLength={1000}
              placeholder="Tell me about your project, footage, and timeline"
              value={formData.message}
              onChange={handleChange('message')}
              className={`${inputClass} min-h-[84px] resize-y`}
            />
          </div>

          {statusNotice.text && (
            <p
              role={statusNotice.type === 'error' ? 'alert' : 'status'}
              className={`font-manrope text-sm ${
                statusNotice.type === 'success' ? 'text-[#F1E9DA]' : 'text-[#AAA397]'
              }`}
            >
              {statusNotice.text}
            </p>
          )}

          <div className="pt-2">
            <Magnetic strength={0.12} maxDistance={6}>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#F1E9DA] px-8 py-3 font-manrope text-sm font-semibold text-[#100F0D] transition-colors duration-200 hover:bg-[#FFF8EB] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </button>
            </Magnetic>
          </div>
        </motion.form>
      </div>

      {/* Compact Grid-Aligned Footer */}
      <footer className="mt-14 flex flex-col gap-4 border-t border-[#393632] pt-6 font-manrope text-sm sm:mt-16 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-6">
          <a
            href={profile.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="group inline-flex min-h-[44px] items-center gap-1.5 font-medium text-[#F1E9DA]/85 transition-colors hover:text-[#FFF8EB]"
          >
            <span>Instagram</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#AAA397] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FFF8EB] motion-reduce:transform-none" />
          </a>

          <a
            href={`mailto:${profile.email}`}
            className="group inline-flex min-h-[44px] items-center gap-1.5 font-medium text-[#F1E9DA]/85 transition-colors hover:text-[#FFF8EB]"
          >
            <span>{profile.email}</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#AAA397] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FFF8EB] motion-reduce:transform-none" />
          </a>
        </div>

        <div className="flex items-center justify-between gap-8 text-[#AAA397] sm:justify-end">
          <span>© 2026 SEPH</span>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Back to top"
            className="group inline-flex min-h-[44px] items-center gap-1.5 font-medium text-[#F1E9DA]/85 transition-colors hover:text-[#FFF8EB]"
          >
            <span>Back to top</span>
            <ArrowUp className="h-3.5 w-3.5 text-[#AAA397] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:text-[#FFF8EB] motion-reduce:transform-none" />
          </button>
        </div>
      </footer>
      </div>
    </section>
  )
}
