import { Suspense, lazy, useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import CinematicBackground from './components/CinematicBackground'
import CinematicEntrance from './components/CinematicEntrance'
import CustomCursor from './components/CustomCursor'
import Navbar from './components/Navbar'
import BackToTop from './components/BackToTop'
import Hero from './sections/Hero'
import MarqueeTicker from './components/MarqueeTicker'
import SelectedWork from './sections/SelectedWork'
import About from './sections/About'
import Services from './sections/Services'
import Contact from './sections/Contact'
import ProjectModal from './components/ProjectModal'

const SteelBookPreview = lazy(() => import('./pages/SteelBookPreview'))
const PortfolioPreview = lazy(() => import('./pages/PortfolioPreview'))

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, '') || '/'
}

export default function App() {
  const [activeProject, setActiveProject] = useState(null)
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  )

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigateTo = (targetPath) => {
    if (window.location.pathname === targetPath) return
    window.history.pushState({}, '', targetPath)
    setPathname(targetPath)
  }

  const normalizedPath = normalizePath(pathname)

  if (normalizedPath === '/steelbook-preview') {
    return (
      <Suspense
        fallback={
          <div className="flex h-screen w-screen items-center justify-center bg-[#080808] font-mono text-xs uppercase tracking-[0.2em] text-[#F2F0E9]/60">
            Loading Studio
          </div>
        }
      >
        <SteelBookPreview onNavigateHome={() => navigateTo('/')} />
      </Suspense>
    )
  }

  if (normalizedPath === '/portfolio-preview') {
    return (
      <Suspense
        fallback={
          <div className="flex h-[100dvh] w-full items-center justify-center bg-[#080808]" />
        }
      >
        <PortfolioPreview />
      </Suspense>
    )
  }

  return (
    <div className="min-h-screen bg-[#0F1432] text-[#F2F0E9] selection:bg-[#FF001E] selection:text-[#F2F0E9] relative">
      {/* Unified Multi-Layered 3D Cinematic Background Environment */}
      <CinematicBackground />

      {/* Full-Screen Cinematic SEPH Title Sequence */}
      <CinematicEntrance />

      {/* Minimal Custom Cursor */}
      <CustomCursor />

      {/* Back to Top Floating Button */}
      <BackToTop />

      {/* Editorial Navigation */}
      <Navbar />

      {/* Main Content Flow — fully ready and rendered underneath */}
      <main className="relative z-10 overflow-x-hidden">
        <Hero onSelectProject={(project) => setActiveProject(project)} />
        <MarqueeTicker />
        <SelectedWork onSelectProject={(project) => setActiveProject(project)} />
        <About />
        <Services />
        <Contact />
      </main>

      {/* Project Detail Modal Overlay */}
      <AnimatePresence>
        {activeProject && (
          <ProjectModal
            project={activeProject}
            onClose={() => setActiveProject(null)}
            onSelectProject={setActiveProject}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
