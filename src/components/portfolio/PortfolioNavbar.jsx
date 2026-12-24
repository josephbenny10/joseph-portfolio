import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'

const PRIMARY_LINKS = [
  { id: 'work', label: 'Work' },
  { id: 'about', label: 'About' },
  { id: 'services', label: 'Services' },
]

/**
 * Single horizontally centered navigation for /portfolio-preview:
 * Desktop: Work   About   Services   |   Get in Touch ↗
 * Mobile: Minimal top-right hamburger drawer with all four links.
 */
export default function PortfolioNavbar({ hidden = false, reducedMotion = false }) {
  const [activeSection, setActiveSection] = useState('work')
  const [isScrolledPastHero, setIsScrolledPastHero] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (hidden) setMobileOpen(false)
  }, [hidden])

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0
      const vh = window.innerHeight || 800
      setIsScrolledPastHero(y > vh * 0.65)

      if (vh + y >= document.documentElement.scrollHeight - 90) {
        setActiveSection('contact')
        return
      }

      const focalLine = vh * 0.38
      let current = 'work'
      for (const { id } of ['work', 'about', 'services', 'contact']) {
        const el = document.getElementById(id)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        if (rect.top <= focalLine && rect.bottom > focalLine) {
          current = id
          break
        }
      }
      setActiveSection(current)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const scrollToSection = (id) => {
    setMobileOpen(false)
    const el = document.getElementById(id)
    if (!el) return
    el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <header
      className={`fixed inset-x-0 top-0 z-30 overflow-hidden transition-all duration-200 ${
        hidden ? 'pointer-events-none opacity-0' : 'opacity-100'
      } ${
        isScrolledPastHero
          ? 'bg-[#100F0D]/92 backdrop-blur-sm'
          : 'bg-transparent'
      }`}
    >
      {isScrolledPastHero && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            maskImage: 'linear-gradient(to right, black 0%, transparent 45%, black 100%)',
            WebkitMaskImage: 'linear-gradient(to right, black 0%, transparent 45%, black 100%)',
          }}
        >
          <img
            src="/assets/images/vintage-print-bg.webp"
            alt=""
            decoding="async"
            style={{ objectPosition: '15% 18%', transform: 'scale(1.12)' }}
            className="h-full w-full object-cover select-none"
          />
        </div>
      )}

      <div className="relative z-[1] mx-auto flex h-[68px] w-full max-w-[1600px] items-center justify-end pt-[env(safe-area-inset-top)] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] sm:px-8 md:h-[76px] md:justify-center lg:px-12">
        {/* Desktop: Horizontally centered navigation group */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center justify-center gap-9 md:flex"
        >
          {PRIMARY_LINKS.map((item) => {
            const isActive = activeSection === item.id
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault()
                  scrollToSection(item.id)
                }}
                className={`group relative inline-flex min-h-[44px] items-center font-manrope text-[15px] font-medium tracking-normal transition-all duration-200 ${
                  isActive
                    ? 'text-[#F1E9DA] opacity-100'
                    : 'text-[#F1E9DA] opacity-65 hover:text-[#FFF8EB] hover:opacity-100'
                }`}
              >
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-2 left-0 h-[1.5px] w-full origin-left bg-[#F1E9DA] transition-transform duration-200 ease-out ${
                    isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </a>
            )
          })}

          {/* Thin vertical separator: 16px tall */}
          <span aria-hidden="true" className="h-4 w-px bg-[#393632]" />

          {/* Contact CTA link with warm-ivory ArrowUpRight */}
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault()
              scrollToSection('contact')
            }}
            className={`group relative inline-flex min-h-[44px] items-center gap-1.5 font-manrope text-[15px] font-medium tracking-normal transition-all duration-200 ${
              activeSection === 'contact'
                ? 'text-[#F1E9DA] opacity-100'
                : 'text-[#F1E9DA] opacity-80 hover:text-[#FFF8EB] hover:opacity-100'
            }`}
          >
            <span>Get in Touch</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#F1E9DA] transition-all duration-200 ease-out group-hover:translate-x-[3px] group-hover:-translate-y-[3px] group-hover:text-[#FFF8EB] motion-reduce:transform-none" />
            <span
              aria-hidden="true"
              className={`absolute bottom-2 left-0 h-[1.5px] w-full origin-left bg-[#F1E9DA] transition-transform duration-200 ease-out ${
                activeSection === 'contact' ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
              }`}
            />
          </a>
        </nav>

        {/* Mobile: Minimal top-right hamburger toggle (no SEPH logo) */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="inline-flex h-11 w-11 items-center justify-center text-[#F1E9DA] opacity-90 transition-all duration-200 hover:text-[#FFF8EB] hover:opacity-100 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Minimal Mobile Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="relative overflow-hidden border-t border-[#393632] bg-[#100F0D]/96 px-5 py-3 backdrop-blur-sm md:hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.22]"
            style={{
              maskImage:
                'radial-gradient(ellipse 85% 95% at 92% 78%, black 0%, rgba(0,0,0,0.5) 48%, transparent 88%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 85% 95% at 92% 78%, black 0%, rgba(0,0,0,0.5) 48%, transparent 88%)',
            }}
          >
            <img
              src="/assets/images/vintage-print-bg.webp"
              alt=""
              decoding="async"
              style={{ objectPosition: '0% 100%', transform: 'scale(1.1) scaleX(-1)' }}
              className="h-full w-full object-cover select-none"
            />
          </div>
          <div className="relative z-[1] flex flex-col">
            {PRIMARY_LINKS.map((item) => {
              const isActive = activeSection === item.id
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault()
                    scrollToSection(item.id)
                  }}
                  className={`flex min-h-[44px] items-center justify-between font-manrope text-[15px] font-medium transition-all duration-200 ${
                    isActive
                      ? 'text-[#F1E9DA] opacity-100'
                      : 'text-[#F1E9DA] opacity-65 hover:text-[#FFF8EB] hover:opacity-100'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="h-[1.5px] w-4 bg-[#F1E9DA]" aria-hidden="true" />
                  )}
                </a>
              )
            })}

            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault()
                scrollToSection('contact')
              }}
              className={`group flex min-h-[44px] items-center justify-between font-manrope text-[15px] font-medium transition-all duration-200 ${
                activeSection === 'contact'
                  ? 'text-[#F1E9DA] opacity-100'
                  : 'text-[#F1E9DA] opacity-80 hover:text-[#FFF8EB] hover:opacity-100'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <span>Get in Touch</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#F1E9DA] transition-all duration-200 group-hover:translate-x-[3px] group-hover:-translate-y-[3px] group-hover:text-[#FFF8EB] motion-reduce:transform-none" />
              </span>
              {activeSection === 'contact' && (
                <span className="h-[1.5px] w-4 bg-[#F1E9DA]" aria-hidden="true" />
              )}
            </a>
          </div>
        </nav>
      )}
    </header>
  )
}
